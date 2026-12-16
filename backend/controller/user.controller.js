import {
  ConfirmSignUpCommand,
  InitiateAuthCommand,
  ResendConfirmationCodeCommand,
  SignUpCommand,
  AdminGetUserCommand,
  ForgotPasswordCommand,
  ConfirmForgotPasswordCommand,
  RevokeTokenCommand,
} from "@aws-sdk/client-cognito-identity-provider";
import { getCognitoClient } from "../api/cognito.js";
import { getCookie, setCookie, deleteCookie } from "hono/cookie";
import { getDriveClient } from "../api/googleClients.js";
import * as XLSX from "xlsx";

export const normalizePhone = (raw) => {
  if (!raw) return "";
  let digits = String(raw).replace(/\D/g, "");
  if (digits.length === 11 && digits.startsWith("1")) {
    digits = digits.slice(1);
  }
  return digits;
};

const getRefreshTokenCookieOptions = (remember = false) => {
  const options = {
    httpOnly: true,
    secure: true,
    sameSite: "Lax",
    path: "/",
  };
  if (remember) {
    options.maxAge = 30 * 24 * 60 * 60; // 30 days
  }
  return options;
};

const getRememberCookieOptions = (remember = false) => {
  const options = {
    httpOnly: false,
    secure: true,
    sameSite: "Lax",
    path: "/",
  };
  if (remember) {
    options.maxAge = 30 * 24 * 60 * 60; // 30 days
  }
  return options;
};

export const signInController = async (c) => {
  const authHeader = c.req.header("Authorization");
  if (!authHeader || !authHeader.startsWith("Basic ")) {
    return c.json(
      { error: "Unauthorized", message: "Missing or invalid Basic Authorization header." },
      401
    );
  }

  let remember = false;
  try {
    const body = await c.req.json();
    remember = !!body.remember;
  } catch {
    // Body might be empty, ignore
  }

  const base64Credentials = authHeader.slice(6).trim();
  const credentials = Buffer.from(base64Credentials, "base64").toString("utf-8");
  const colonIndex = credentials.indexOf(":");

  if (colonIndex === -1) {
    return c.json(
      { error: "InvalidCredentials", message: "Malformed credentials format." },
      400
    );
  }

  const phone = credentials.slice(0, colonIndex);
  const password = credentials.slice(colonIndex + 1);
  const cleanPhone = normalizePhone(phone);

  console.log("Sign In requested");

  const env = c.env;
  const AWS_COGNITO_CLIENT_ID = env.AWS_COGNITO_CLIENT_ID;
  const cognitoClient = getCognitoClient(env);

  const params = {
    AuthFlow: "USER_PASSWORD_AUTH",
    ClientId: AWS_COGNITO_CLIENT_ID,
    AuthParameters: {
      USERNAME: "+1" + cleanPhone,
      PASSWORD: password,
    },
  };

  const command = new InitiateAuthCommand(params);

  try {
    const response = await cognitoClient.send(command);
    const accessToken = response.AuthenticationResult.AccessToken;
    const refreshToken = response.AuthenticationResult.RefreshToken;
    const idToken = response.AuthenticationResult.IdToken;

    const payload = JSON.parse(
      Buffer.from(accessToken.split(".")[1], "base64"),
    );
    const groups = payload["cognito:groups"] || [];
    const group = groups[0] || null;

    if (refreshToken) {
      setCookie(
        c,
        "refreshToken",
        refreshToken,
        getRefreshTokenCookieOptions(remember),
      );
      if (remember) {
        setCookie(c, "remember", "true", getRememberCookieOptions(true));
      } else {
        deleteCookie(c, "remember", { path: "/" });
      }
    }

    // Link cognito_sub and ensure is_registered = 1 in D1
    if (env?.DB && payload?.sub && cleanPhone) {
      try {
        const clean10 = cleanPhone;
        const clean11 = "1" + clean10;

        let memberName = "";
        if (idToken) {
          try {
            const idPayload = JSON.parse(
              Buffer.from(idToken.split(".")[1], "base64").toString("utf-8"),
            );
            memberName = (idPayload.name || "").trim();
          } catch (e) {
            console.warn("Could not parse idToken payload for name:", e);
          }
        }

        if (memberName) {
          c.executionCtx?.waitUntil?.(
            env.DB.prepare(
              `UPDATE church_members
               SET is_registered = 1, cognito_sub = ?
               WHERE name = ? AND (phone_clean = ? OR phone_clean = ?) AND status != 'REMOVED'`,
            )
              .bind(payload.sub, memberName, clean10, clean11)
              .run()
              .catch(() => {}),
          );
        } else {
          c.executionCtx?.waitUntil?.(
            (async () => {
              const matchedMembers = await env.DB.prepare(
                `SELECT id FROM church_members
                 WHERE (phone_clean = ? OR phone_clean = ?) AND status != 'REMOVED'`,
              )
                .bind(clean10, clean11)
                .all();

              if (matchedMembers?.results?.length === 1) {
                await env.DB.prepare(
                  "UPDATE church_members SET is_registered = 1, cognito_sub = ? WHERE id = ?",
                )
                  .bind(payload.sub, matchedMembers.results[0].id)
                  .run();
              }
            })().catch(() => {}),
          );
        }
      } catch (linkErr) {
        console.warn("Could not link member cognito_sub in D1:", linkErr.message);
      }
    }

    return c.json({
      accessToken: accessToken,
      idToken: idToken,
      group: group,
      groups: groups,
      remember: !!remember,
    });
  } catch (error) {
    console.error("signInController error:", error);
    return c.json(
      {
        error: error.name || "AuthenticationFailed",
        message: error.message || "Sign in failed.",
      },
      error.$metadata?.httpStatusCode || 403
    );
  }
};

export const refreshSignInController = async (c) => {
  console.log("Refresh Sign In requested");
  const cookieRefreshToken = getCookie(c, "refreshToken");
  let bodyRefreshToken = null;

  try {
    const body = await c.req.json();
    bodyRefreshToken = body?.refreshToken;
  } catch {
    // Body might be empty, which is expected when using cookies
  }

  const tokenToUse = cookieRefreshToken || bodyRefreshToken;

  if (!tokenToUse) {
    return c.json({ error: "No refresh token provided" }, 401);
  }

  const env = c.env;
  const AWS_COGNITO_CLIENT_ID = env.AWS_COGNITO_CLIENT_ID;
  const cognitoClient = getCognitoClient(env);

  const params = {
    AuthFlow: "REFRESH_TOKEN_AUTH",
    ClientId: AWS_COGNITO_CLIENT_ID,
    AuthParameters: {
      REFRESH_TOKEN: tokenToUse,
    },
  };

  const command = new InitiateAuthCommand(params);

  try {
    const response = await cognitoClient.send(command);
    const accessToken = response.AuthenticationResult.AccessToken;
    const newRefreshToken = response.AuthenticationResult.RefreshToken;
    const idToken = response.AuthenticationResult.IdToken;
    const payload = JSON.parse(
      Buffer.from(accessToken.split(".")[1], "base64"),
    );
    const groups = payload["cognito:groups"] || [];
    const group = groups[0] || null;

    const isRemembered = getCookie(c, "remember") === "true";
    const tokenToPersist = newRefreshToken || tokenToUse;
    setCookie(
      c,
      "refreshToken",
      tokenToPersist,
      getRefreshTokenCookieOptions(isRemembered),
    );
    if (isRemembered) {
      setCookie(c, "remember", "true", getRememberCookieOptions(true));
    }

    return c.json({
      accessToken: accessToken,
      idToken: idToken,
      group: group,
      groups: groups,
      remember: isRemembered,
    });
  } catch (error) {
    console.error("refreshSignInController error:", error);
    return c.json(
      {
        error: error.name || "RefreshFailed",
        message: error.message || "Failed to refresh authentication session.",
      },
      error.$metadata?.httpStatusCode || 403
    );
  }
};

let sheetCache = {
  rows: null,
  lastFetch: 0,
};
const CACHE_TTL = 3600 * 1000; // 1 hour

const checkUserInSheet = async (env, name, phone) => {
  let rows;
  const now = Date.now();

  if (sheetCache.rows && now - sheetCache.lastFetch < CACHE_TTL) {
    rows = sheetCache.rows;
  } else {
    try {
      const drive = getDriveClient(env, [
        "https://www.googleapis.com/auth/drive.readonly",
      ]);
      const fileId =
        env?.CHURCH_REGISTRY_FILE_ID ||
        "1Uk154FmBfVHIcv8xU5V_CuTBte4QXn6D";

      // 1. Download the file as a buffer (binary data)
      const response = await drive.files.get(
        { fileId, alt: "media" },
        { responseType: "arraybuffer" },
      );

      // 2. Parse the buffer
      const workbook = XLSX.read(response.data, { type: "buffer" });

      // 3. Get the first sheet's data as an array of arrays
      const firstSheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[firstSheetName];

      rows = XLSX.utils.sheet_to_json(worksheet, { header: 1 });

      if (rows && rows.length > 0) {
        sheetCache.rows = rows;
        sheetCache.lastFetch = now;
      }
    } catch (error) {
      console.error("Drive/Excel API Error:", error);
      return false;
    }
  }

  if (!rows || rows.length === 0) {
    return false;
  }

  const matchFound = rows.some((row) => {
    const rowNameRaw = row[1]; // Column B
    const rowPhoneRaw = row[9]; // Column J
    const statusRaw = row[3];

    const rowName = rowNameRaw?.toString().trim();
    const rowPhoneClean = normalizePhone(rowPhoneRaw);
    const status = statusRaw?.toString().trim();

    const inputName = String(name || "").trim();
    const inputPhoneClean = normalizePhone(phone);

    const isNameMatch = rowName === inputName;
    const isPhoneMatch = rowPhoneClean === inputPhoneClean;
    const isNotRemoved = status !== "제적";

    return isNameMatch && isPhoneMatch && isNotRemoved;
  });

  return matchFound;
};

export const verifyMemberInD1 = async (env, name, phone) => {
  const clean10 = normalizePhone(phone);
  const clean11 = "1" + clean10;
  const trimmedName = String(name || "").trim();

  if (!trimmedName || !clean10) return null;

  const member = await env.DB.prepare(
    `SELECT id, name, phone_clean, status
     FROM church_members
     WHERE name = ? AND (phone_clean = ? OR phone_clean = ?) AND status != 'REMOVED'
     LIMIT 1`,
  )
    .bind(trimmedName, clean10, clean11)
    .first();

  return member || null;
};

export const signUpController = async (c) => {
  const body = c.req.valid("json");
  const env = c.env;
  const cleanPhone = normalizePhone(body.phone);
  const cleanName = String(body.name || "").trim();

  try {
    let member = null;
    let useD1 = false;

    if (env?.DB) {
      try {
        const hasD1Members = await env.DB.prepare(
          "SELECT 1 FROM church_members WHERE status != 'REMOVED' LIMIT 1",
        ).first();
        useD1 = Boolean(hasD1Members);
      } catch {
        useD1 = false;
      }
    }

    if (useD1) {
      member = await verifyMemberInD1(env, cleanName, cleanPhone);
    } else {
      member = await checkUserInSheet(env, cleanName, cleanPhone);
    }

    if (!member) {
      return c.json({ error: "NonMemberException" }, 403);
    }

    console.log(`Member verified via ${useD1 ? "D1" : "Sheet"}, proceeding to Cognito...`);
  } catch (err) {
    console.error("Authorization check failed:", err);
    return c.json({ error: "InternalServerError" }, 500);
  }

  const AWS_COGNITO_CLIENT_ID = env.AWS_COGNITO_CLIENT_ID;
  const cognitoClient = getCognitoClient(env);

  const params = {
    ClientId: AWS_COGNITO_CLIENT_ID,
    Username: "+1" + cleanPhone,
    Password: body.password,
    UserAttributes: [
      {
        Name: "name",
        Value: cleanName,
      },
    ],
  };

  const command = new SignUpCommand(params);
  try {
    const response = await cognitoClient.send(command);
    return c.json({
      success: true,
      userSub: response.UserSub,
      userConfirmed: response.UserConfirmed,
      codeDeliveryDetails: response.CodeDeliveryDetails || null,
    });
  } catch (error) {
    return c.json(
      {
        error: error.name,
        message: error.message,
      },
      error.$metadata?.httpStatusCode || 400,
    );
  }
};

export const confirmSignUpController = async (c) => {
  const body = c.req.valid("json");
  const env = c.env;
  const AWS_COGNITO_CLIENT_ID = env.AWS_COGNITO_CLIENT_ID;
  const cognitoClient = getCognitoClient(env);
  const cleanPhone = normalizePhone(body.phone);

  const input = {
    ClientId: AWS_COGNITO_CLIENT_ID,
    Username: "+1" + cleanPhone,
    ConfirmationCode: body.confirmCode,
  };
  const command = new ConfirmSignUpCommand(input);

  try {
    await cognitoClient.send(command);

    if (env?.DB && cleanPhone) {
      try {
        const clean10 = cleanPhone;
        const clean11 = "1" + clean10;
        let memberName = String(body.name || "").trim();

        c.executionCtx?.waitUntil?.(
          (async () => {
            if (!memberName) {
              try {
                const userData = await cognitoClient.send(
                  new AdminGetUserCommand({
                    UserPoolId: env.AWS_COGNITO_USER_POOL_ID,
                    Username: "+1" + clean10,
                  }),
                );
                const nameAttr = userData.UserAttributes?.find(
                  (a) => a.Name === "name",
                );
                if (nameAttr?.Value) {
                  memberName = nameAttr.Value.trim();
                }
              } catch (e) {
                console.warn(
                  "Could not fetch user name from Cognito during confirmSignUp:",
                  e.message,
                );
              }
            }

            if (memberName) {
              await env.DB.prepare(
                `UPDATE church_members
                 SET is_registered = 1
                 WHERE name = ? AND (phone_clean = ? OR phone_clean = ?) AND status != 'REMOVED'`,
              )
                .bind(memberName, clean10, clean11)
                .run();
            } else {
              const matched = await env.DB.prepare(
                `SELECT id FROM church_members
                 WHERE (phone_clean = ? OR phone_clean = ?) AND status != 'REMOVED'`,
              )
                .bind(clean10, clean11)
                .all();
              if (matched?.results?.length === 1) {
                await env.DB.prepare(
                  "UPDATE church_members SET is_registered = 1 WHERE id = ?",
                )
                  .bind(matched.results[0].id)
                  .run();
              }
            }
          })().catch(() => {}),
        );
      } catch (dbErr) {
        console.warn("Could not mark member as is_registered in D1:", dbErr.message);
      }
    }

    return c.json({ success: true });
  } catch (error) {
    return c.json(
      {
        error: error.name,
        message: error.message,
      },
      error.$metadata?.httpStatusCode || 400,
    );
  }
};

export const requestConfirmController = async (c) => {
  const body = c.req.valid("json");
  const phone = body.phone || c.req.query("phone");
  const cleanPhone = normalizePhone(phone);
  const username = "+1" + cleanPhone;

  const env = c.env;
  const AWS_COGNITO_CLIENT_ID = env.AWS_COGNITO_CLIENT_ID;
  const cognitoClient = getCognitoClient(env);

  try {
    const getUserCommand = new AdminGetUserCommand({
      UserPoolId: env.AWS_COGNITO_USER_POOL_ID,
      Username: username,
    });
    const user = await cognitoClient.send(getUserCommand);

    if (user.UserStatus === "CONFIRMED") {
      return c.json(
        {
          error: "UserAlreadyConfirmedException",
          message: "이미 인증이 완료된 회원입니다.",
        },
        400,
      );
    }
  } catch (error) {
    if (error.name === "UserNotFoundException") {
      return c.json(
        {
          error: "UserNotFoundException",
          message: "등록되지 않은 회원입니다.",
        },
        404,
      );
    }
    console.error("Error checking user status:", error);
  }

  const input = {
    ClientId: AWS_COGNITO_CLIENT_ID,
    Username: username,
  };
  const command = new ResendConfirmationCodeCommand(input);

  try {
    const response = await cognitoClient.send(command);
    return c.json({
      success: true,
      codeDeliveryDetails: response.CodeDeliveryDetails || null,
    });
  } catch (error) {
    return c.json(
      {
        error: error.name,
        message: error.message,
      },
      error.$metadata?.httpStatusCode || 400,
    );
  }
};

export const signOutController = async (c) => {
  const env = c.env;
  const cognitoClient = getCognitoClient(env);
  const refreshToken = getCookie(c, "refreshToken");

  if (refreshToken) {
    try {
      const command = new RevokeTokenCommand({
        ClientId: env.AWS_COGNITO_CLIENT_ID,
        Token: refreshToken,
      });
      await cognitoClient.send(command);
    } catch (error) {
      console.warn("RevokeToken warning:", error.message);
    }
  }

  deleteCookie(c, "refreshToken", { path: "/" });
  deleteCookie(c, "remember", { path: "/" });

  return c.body(null, 200);
};

export const forgotPasswordController = async (c) => {
  const body = c.req.valid("json");
  const cleanPhone = normalizePhone(body.phone);
  const username = "+1" + cleanPhone;

  const env = c.env;
  const AWS_COGNITO_CLIENT_ID = env.AWS_COGNITO_CLIENT_ID;
  const cognitoClient = getCognitoClient(env);

  const input = {
    ClientId: AWS_COGNITO_CLIENT_ID,
    Username: username,
  };
  const command = new ForgotPasswordCommand(input);

  try {
    const response = await cognitoClient.send(command);
    return c.json({
      success: true,
      codeDeliveryDetails: response.CodeDeliveryDetails || null,
    });
  } catch (error) {
    return c.json(
      {
        error: error.name,
        message: error.message,
      },
      error.$metadata?.httpStatusCode || 400,
    );
  }
};

export const confirmForgotPasswordController = async (c) => {
  const body = c.req.valid("json");
  const cleanPhone = normalizePhone(body.phone);
  const username = "+1" + cleanPhone;
  const code = body.confirmCode;
  const password = body.password;

  const env = c.env;
  const AWS_COGNITO_CLIENT_ID = env.AWS_COGNITO_CLIENT_ID;
  const cognitoClient = getCognitoClient(env);

  const input = {
    ClientId: AWS_COGNITO_CLIENT_ID,
    Username: username,
    ConfirmationCode: code,
    Password: password,
  };
  const command = new ConfirmForgotPasswordCommand(input);

  try {
    await cognitoClient.send(command);

    if (env?.DB && cleanPhone) {
      try {
        const clean10 = cleanPhone;
        const clean11 = "1" + clean10;
        let memberName = String(body.name || "").trim();

        c.executionCtx?.waitUntil?.(
          (async () => {
            if (!memberName) {
              try {
                const userData = await cognitoClient.send(
                  new AdminGetUserCommand({
                    UserPoolId: env.AWS_COGNITO_USER_POOL_ID,
                    Username: "+1" + clean10,
                  }),
                );
                const nameAttr = userData.UserAttributes?.find(
                  (a) => a.Name === "name",
                );
                if (nameAttr?.Value) {
                  memberName = nameAttr.Value.trim();
                }
              } catch (e) {
                console.warn(
                  "Could not fetch user name from Cognito during confirmSignUp:",
                  e.message,
                );
              }
            }

            if (memberName) {
              await env.DB.prepare(
                `UPDATE church_members
                 SET is_registered = 1
                 WHERE name = ? AND (phone_clean = ? OR phone_clean = ?) AND status != 'REMOVED'`,
              )
                .bind(memberName, clean10, clean11)
                .run();
            } else {
              const matched = await env.DB.prepare(
                `SELECT id FROM church_members
                 WHERE (phone_clean = ? OR phone_clean = ?) AND status != 'REMOVED'`,
              )
                .bind(clean10, clean11)
                .all();
              if (matched?.results?.length === 1) {
                await env.DB.prepare(
                  "UPDATE church_members SET is_registered = 1 WHERE id = ?",
                )
                  .bind(matched.results[0].id)
                  .run();
              }
            }
          })().catch(() => {}),
        );
      } catch (dbErr) {
        console.warn("Could not mark member as is_registered in D1:", dbErr.message);
      }
    }

    return c.json({ success: true });
  } catch (error) {
    return c.json(
      {
        error: error.name,
        message: error.message,
      },
      error.$metadata?.httpStatusCode || 400,
    );
  }
};
