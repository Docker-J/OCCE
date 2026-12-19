import { createContext, use, useState, useEffect, useCallback, useRef } from "react";
import { registerToken, unregisterToken, unlinkTokenRole } from "../api/notification";
import { useShallow } from "zustand/react/shallow";
import useAuthStore from "../store/useAuthStore";
import useSnackbar from "../util/useSnackbar";
import { Button, IconButton } from "@mui/material";
import { useNavigate } from "react-router";
import FullScreenLoading from "../common/FullScreenLoading";
import { detectPushEnvironment } from "../util/pushEnvironment";

import LaunchIcon from "@mui/icons-material/Launch";

const VAPID_KEY =
  import.meta.env.VITE_APP_FCM_VAPID_KEY ||
  "BOLDzFLzljc4HkyVktgjo4-_QoXFxx__XZS6xBmGouvsisXHHe--2dSUUJtQ2cerl3v7ONBhrAPM661xRbpQcqo";

export const NotificationContext = createContext();

export const useNotification = () => use(NotificationContext);

export const NotificationProvider = ({ children }) => {
  const navigate = useNavigate();
  const { openSnackbar, closeSnackbar } = useSnackbar();

  const [enabled, setEnabled] = useState(() => {
    const env = detectPushEnvironment();
    if (
      env.isInAppBrowser ||
      (env.isIOS && !env.isStandalone) ||
      !env.isPushSupported
    ) {
      return false;
    }
    return (
      Notification.permission === "granted" &&
      localStorage.getItem("notifications_opt_out") !== "true"
    );
  });
  
  const [isLoading, setIsLoading] = useState(false);

  const action = useCallback(
    (targetAction) => {
      return (
        <IconButton
          onClick={() => {
            closeSnackbar();
            if (targetAction && targetAction.startsWith("http") && !targetAction.includes("oncce.ca")) {
              window.open(targetAction, "_blank");
            } else {
              const pathname = targetAction.startsWith("http")
                ? new URL(targetAction).pathname
                : targetAction;
              navigate(pathname);
            }
          }}
        >
          <LaunchIcon />
        </IconButton>
      );
    },
    [closeSnackbar, navigate]
  );

  const initPushOptions = useCallback(
    async (forcePrompt = false) => {
      const guideAction = (
        <Button
          color="inherit"
          size="small"
          sx={{ fontWeight: 700, whiteSpace: "nowrap" }}
          onClick={() => {
            closeSnackbar();
            navigate("/notification-guide");
          }}
        >
          설정 방법
        </Button>
      );

      const env = detectPushEnvironment();

      if (env.isInAppBrowser) {
        setEnabled(false);
        if (forcePrompt) {
          openSnackbar(
            "warning",
            `${env.inAppName}에서는 알림을 켤 수 없습니다. 외부 브라우저로 열어주세요.`,
            guideAction
          );
        }
        return;
      }

      if (!env.isPushSupported || (env.isIOS && !env.isStandalone)) {
        setEnabled(false);
        if (forcePrompt) {
          if (env.isIOS && !env.isStandalone) {
            openSnackbar(
              "info",
              "아이폰은 Safari/Chrome에서 '홈 화면에 추가' 후 알림을 켤 수 있습니다.",
              guideAction
            );
          } else {
            openSnackbar(
              "error",
              "이 브라우저는 알림 기능을 지원하지 않습니다.",
              guideAction
            );
          }
        }
        return;
      }

      if (!forcePrompt && localStorage.getItem("notifications_opt_out") === "true") {
        setEnabled(false);
        return;
      }

      const currentPermission = Notification.permission;

      if (!forcePrompt && currentPermission !== "granted") {
        setEnabled(false);
        return;
      }

      if (forcePrompt && currentPermission === "denied") {
        openSnackbar(
          "warning",
          "알림 권한이 차단되어 있습니다. 브라우저 설정에서 허용해 주세요.",
          guideAction
        );
        setEnabled(false);
        return;
      }

      if (forcePrompt) {
        localStorage.removeItem("notifications_opt_out");
      }

      try {
        if (forcePrompt) setIsLoading(true);
        const registration = await navigator.serviceWorker.register("/firebase-messaging-sw.js");
        const readyRegistration = await Promise.race([
          navigator.serviceWorker.ready,
          new Promise((resolve) => setTimeout(() => resolve(registration), 3000)),
        ]);

        let permission = currentPermission;
        if (permission !== "granted") {
          console.log("권한 요청 중...");
          permission = await Notification.requestPermission();
        }

        if (permission === "granted") {
          const [{ getToken, onMessage, getMessaging }, { firebaseInstance }] =
            await Promise.all([
              import("firebase/messaging"),
              import("../api/firebase"),
            ]);
          const messaging = getMessaging(firebaseInstance);

          const token = await getToken(messaging, {
            vapidKey: VAPID_KEY,
            serviceWorkerRegistration: readyRegistration || registration,
          });

          console.log("FCM Token:", token);

          if (token) {
            const lastRefresh = localStorage.getItem("last_fcm_token_refresh");
            const now = Date.now();
            // Refresh token TTL every 1 hour (3,600,000ms)
            const shouldRefreshTTL = !lastRefresh || (now - parseInt(lastRefresh, 10) > 3600000);

            if (shouldRefreshTTL || forcePrompt) {
              console.log("Registering / Refreshing FCM token in database...");
              const isRemembered =
                document.cookie.includes("remember=true") ||
                localStorage.getItem("remember") === "true";
              try {
                await registerToken(token, isRemembered);
                localStorage.setItem("last_fcm_token_refresh", now.toString());
              } catch (regErr) {
                console.warn("Failed to register FCM token with backend:", regErr);
              }
            }
          }

          setEnabled(true);

          if (forcePrompt) {
            openSnackbar("success", "알림 설정이 완료되었습니다!");
          }

          onMessage(messaging, (payload) => {
            console.log("Message Received.", payload);
            const title = payload.data?.title || payload.notification?.title || "OCCE 알림";
            const body = payload.data?.body || payload.notification?.body || "";
            const displayMessage = body ? `${title} | ${body}` : title;
            const clickAction = payload.data?.click_action || payload.notification?.click_action;
            openSnackbar("info", displayMessage, action(clickAction));
          });
        } else if (forcePrompt) {
          openSnackbar("warning", "알림 권한이 거부되었습니다.", guideAction);
          setEnabled(false);
        }
      } catch (e) {
        console.error("FCM initPushOptions error:", e);
        if (forcePrompt) {
          openSnackbar("error", "알림 설정 중 오류가 발생했습니다.");
          setEnabled(false);
        }
        // Background sync failures will not disable the UI if browser permission is already granted
      } finally {
        if (forcePrompt) setIsLoading(false);
      }
    },
    [action, closeSnackbar, navigate, openSnackbar]
  );

  const {
    authenticated,
    isLeader,
    admin,
    isRemembered: isRememberedStore,
  } = useAuthStore(
    useShallow((state) => ({
      authenticated: state.authenticated,
      isLeader: state.isLeader,
      admin: state.admin,
      isRemembered: state.isRemembered,
    }))
  );
  const prevAuthRef = useRef(authenticated);

  useEffect(() => {
    initPushOptions(false);

    if (typeof window !== "undefined" && "permissions" in navigator && navigator.permissions?.query) {
      navigator.permissions
        .query({ name: "notifications" })
        .then((permissionStatus) => {
          permissionStatus.onchange = () => {
            const isGranted = permissionStatus.state === "granted";
            const isOptedOut = localStorage.getItem("notifications_opt_out") === "true";
            setEnabled(isGranted && !isOptedOut);
          };
        })
        .catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    // Automatically sync roles or unlink upon login/logout state changes
    const syncRole = async () => {
      if (!("Notification" in window) || Notification.permission !== "granted") return;
      if (localStorage.getItem("notifications_opt_out") === "true") return;

      try {
        const [{ getMessaging, getToken }, { firebaseInstance }, registration] =
          await Promise.all([
            import("firebase/messaging"),
            import("../api/firebase"),
            navigator.serviceWorker.ready,
          ]);
        const messaging = getMessaging(firebaseInstance);
        const token = await getToken(messaging, {
          vapidKey: VAPID_KEY,
          serviceWorkerRegistration: registration,
        });

        if (!token) return;

        if (authenticated) {
          const isRemembered =
            isRememberedStore ||
            document.cookie.includes("remember=true") ||
            localStorage.getItem("remember") === "true";

          if (isRemembered) {
            console.log("Syncing user identity and roles to FCM token for trusted device...");
            await registerToken(token, true);
          } else {
            console.log("Unlinking roles and identity from FCM token (not remembered)...");
            await unlinkTokenRole(token);
          }
        } else if (prevAuthRef.current === true) {
          // Explicitly logged out from an authenticated session
          console.log("Unlinking roles and identity from FCM token on logout...");
          await unlinkTokenRole(token);
        }
      } catch (err) {
        console.warn("FCM token role sync warning:", err);
      } finally {
        prevAuthRef.current = authenticated;
      }
    };

    syncRole();
  }, [authenticated, isLeader, admin, isRememberedStore]);

  const setupPush = async () => {
    await initPushOptions(true);
  };

  const disablePush = async () => {
    setIsLoading(true);
    try {
      const [{ getMessaging, deleteToken, getToken }, { firebaseInstance }] =
        await Promise.all([
          import("firebase/messaging"),
          import("../api/firebase"),
        ]);
      const messaging = getMessaging(firebaseInstance);

      try {
        const token = await getToken(messaging, {
          vapidKey: VAPID_KEY,
        });
        if (token) {
          await unregisterToken(token);
          console.log("Deleted token from database.");
        }
      } catch (e) {
        console.warn("Failed to delete token from database:", e);
      }

      try {
        await deleteToken(messaging);
        console.log("Successfully deleted token from FCM.");
      } catch (e) {
        console.warn("FCM deleteToken failed:", e);
      }

      localStorage.removeItem("last_fcm_token_refresh");
      localStorage.setItem("notifications_opt_out", "true");
      setEnabled(false);
      openSnackbar("success", "알림 수신이 거부되었습니다.");
    } catch (e) {
      console.error(e);
      openSnackbar("error", "설정 변경 중 오류가 발생했습니다.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <NotificationContext value={{ enabled, setupPush, disablePush }}>
      {children}
      {isLoading && <FullScreenLoading />}
    </NotificationContext>
  );
};
