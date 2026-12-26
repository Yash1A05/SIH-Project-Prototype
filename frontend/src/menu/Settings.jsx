import React, { useEffect, useState } from "react";
import { supabase } from "../supabaseClient";

/* =========================================================
   ICONS
========================================================= */

function Icon({ type, size = 20 }) {
  const common = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round",
    strokeLinejoin: "round",
  };

  if (type === "user") {
    return (
      <svg {...common}>
        <circle cx="12" cy="8" r="3.5" />
        <path d="M5 20c.8-4 3.2-6 7-6s6.2 2 7 6" />
      </svg>
    );
  }

  if (type === "settings") {
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="3" />
        <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-1.8 1.8-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5v.1h-2.5v-.1a1.7 1.7 0 0 0-1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1-1.8-1.8.1-.1A1.7 1.7 0 0 0 8.1 15a1.7 1.7 0 0 0-1.5-1H6.5v-2.5h.1a1.7 1.7 0 0 0 1.5-1 1.7 1.7 0 0 0-.3-1.9l-.1-.1 1.8-1.8.1.1a1.7 1.7 0 0 0 1.9.3 1.7 1.7 0 0 0 1-1.5v-.1H15v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1 1.8 1.8-.1.1a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.5 1h.1V14h-.1a1.7 1.7 0 0 0-1.5 1Z" />
      </svg>
    );
  }

  if (type === "bell") {
    return (
      <svg {...common}>
        <path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9Z" />
        <path d="M10 21h4" />
      </svg>
    );
  }

  if (type === "clock") {
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </svg>
    );
  }

  if (type === "logout") {
    return (
      <svg {...common}>
        <path d="M10 5H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h5" />
        <path d="m14 8 4 4-4 4" />
        <path d="M18 12H9" />
      </svg>
    );
  }

  if (type === "edit") {
    return (
      <svg {...common}>
        <path d="M12 20h9" />
        <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z" />
      </svg>
    );
  }

  if (type === "save") {
    return (
      <svg {...common}>
        <path d="M5 4h11l3 3v13H5Z" />
        <path d="M8 4v5h8V4" />
        <path d="M8 20v-6h8v6" />
      </svg>
    );
  }

  if (type === "calendar") {
    return (
      <svg {...common}>
        <rect x="3" y="4" width="18" height="17" rx="2" />
        <path d="M16 2v4M8 2v4M3 9h18" />
      </svg>
    );
  }

  if (type === "sun") {
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
      </svg>
    );
  }

  if (type === "chevron") {
    return (
      <svg {...common}>
        <path d="m8 10 4 4 4-4" />
      </svg>
    );
  }

  return null;
}

/* =========================================================
   TOGGLE
========================================================= */

function Toggle({ checked, onChange }) {
  return (
    <button
      type="button"
      className={`settings-toggle ${checked ? "active" : ""}`}
      onClick={() => onChange(!checked)}
      aria-pressed={checked}
    >
      <span className="settings-toggle-knob" />
    </button>
  );
}

/* =========================================================
   MAIN SETTINGS
========================================================= */

export default function Settings() {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);

  const [theme, setTheme] = useState("Dark");
  const [language, setLanguage] = useState("English");
  const [currency, setCurrency] = useState("BCC (Blue Carbon Credit)");

  const [emailNotifications, setEmailNotifications] = useState(true);
  const [transactionAlerts, setTransactionAlerts] = useState(true);
  const [systemUpdates, setSystemUpdates] = useState(true);

  const [loading, setLoading] = useState(true);
  const [savingPreferences, setSavingPreferences] = useState(false);
  const [savingNotifications, setSavingNotifications] = useState(false);
  const [message, setMessage] = useState("");

  /* =======================================================
     LOAD USER
  ======================================================= */

  useEffect(() => {
    const loadUser = async () => {
      try {
        setLoading(true);

        const {
          data: { user: currentUser },
        } = await supabase.auth.getUser();

        if (!currentUser) {
          setUser(null);
          return;
        }

        setUser(currentUser);

        /* -----------------------------------------------
           PROFILE
        ------------------------------------------------ */

        const { data: profileData } = await supabase
          .from("profiles")
          .select("*")
          .eq("id", currentUser.id)
          .maybeSingle();

        setProfile(profileData || null);

        /* -----------------------------------------------
           LOCAL PREFERENCES
        ------------------------------------------------ */

        const savedPreferences = localStorage.getItem(
          "bluecarbon_settings"
        );

        if (savedPreferences) {
          try {
            const preferences = JSON.parse(savedPreferences);

            if (preferences.theme) {
              setTheme(preferences.theme);
            }

            if (preferences.language) {
              setLanguage(preferences.language);
            }

            if (preferences.currency) {
              setCurrency(preferences.currency);
            }

            if (
              typeof preferences.emailNotifications === "boolean"
            ) {
              setEmailNotifications(
                preferences.emailNotifications
              );
            }

            if (
              typeof preferences.transactionAlerts === "boolean"
            ) {
              setTransactionAlerts(
                preferences.transactionAlerts
              );
            }

            if (
              typeof preferences.systemUpdates === "boolean"
            ) {
              setSystemUpdates(preferences.systemUpdates);
            }
          } catch {
            console.warn("Unable to read saved settings.");
          }
        }
      } catch (error) {
        console.error("Settings loading error:", error);
      } finally {
        setLoading(false);
      }
    };

    loadUser();
  }, []);

  /* =======================================================
     HELPERS
  ======================================================= */

  const displayName =
    profile?.name ||
    profile?.full_name ||
    user?.user_metadata?.full_name ||
    user?.user_metadata?.name ||
    user?.email?.split("@")[0] ||
    "User";

  const displayEmail =
    profile?.email ||
    user?.email ||
    "Email unavailable";

  const displayRole =
    profile?.role ||
    user?.user_metadata?.role ||
    "Project Admin";

  const showMessage = (text) => {
    setMessage(text);

    setTimeout(() => {
      setMessage("");
    }, 2500);
  };

  /* =======================================================
     SAVE PREFERENCES
  ======================================================= */

  const savePreferences = () => {
    setSavingPreferences(true);

    const settings = {
      theme,
      language,
      currency,
      emailNotifications,
      transactionAlerts,
      systemUpdates,
    };

    localStorage.setItem(
      "bluecarbon_settings",
      JSON.stringify(settings)
    );

    setTimeout(() => {
      setSavingPreferences(false);
      showMessage("Preferences saved successfully.");
    }, 350);
  };

  /* =======================================================
     SAVE NOTIFICATIONS
  ======================================================= */

  const saveNotifications = () => {
    setSavingNotifications(true);

    const existingSettings =
      JSON.parse(
        localStorage.getItem("bluecarbon_settings") || "{}"
      ) || {};

    const updatedSettings = {
      ...existingSettings,
      emailNotifications,
      transactionAlerts,
      systemUpdates,
    };

    localStorage.setItem(
      "bluecarbon_settings",
      JSON.stringify(updatedSettings)
    );

    setTimeout(() => {
      setSavingNotifications(false);
      showMessage("Notification settings saved.");
    }, 350);
  };

  /* =======================================================
     LOGOUT
  ======================================================= */

  const handleLogout = async () => {
    try {
      await supabase.auth.signOut();

      window.dispatchEvent(
        new CustomEvent("auth-state-changed")
      );
    } catch (error) {
      console.error("Logout error:", error);
    }
  };

  /* =======================================================
     UI
  ======================================================= */

  return (
    <div className="settings-page">
      <style>{`

        /* =================================================
           PAGE
        ================================================= */

        .settings-page {
          width: 100%;
          min-height: 100%;
          box-sizing: border-box;
          padding: 24px 28px 32px;
          color: var(--text-primary);
          font-family: 'Inter', sans-serif;
          animation: settingsPageIn .35s ease-out;
        }

        @keyframes settingsPageIn {
          from {
            opacity: 0;
            transform: translateY(7px);
          }

          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        @keyframes settingsCardIn {
          from {
            opacity: 0;
            transform: translateY(10px);
          }

          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        @keyframes settingsSpin {
          to {
            transform: rotate(360deg);
          }
        }

        /* =================================================
           HEADER
        ================================================= */

        .settings-header {
          margin-bottom: 24px;
        }

        .settings-title {
          margin: 0;
          font-size: 28px;
          line-height: 1.15;
          font-weight: 700;
          letter-spacing: -.45px;
        }

        .settings-subtitle {
          margin: 7px 0 0;
          color: var(--text-secondary);
          font-size: 13px;
        }

        /* =================================================
           MESSAGE
        ================================================= */

        .settings-message {
          margin-bottom: 15px;
          padding: 11px 13px;
          border-radius: 9px;
          border: 1px solid rgba(34,197,94,.22);
          background: rgba(34,197,94,.07);
          color: #22c55e;
          font-size: 12px;
          animation: settingsPageIn .25s ease-out;
        }

        /* =================================================
           CARD
        ================================================= */

        .settings-card {
          display: grid;
          grid-template-columns: 295px minmax(0, 1fr);
          background: var(--bg-card);
          border: 1px solid var(--border);
          border-radius: 12px;
          margin-bottom: 16px;
          overflow: hidden;
          animation: settingsCardIn .35s ease-out both;
          transition:
            transform .22s ease,
            border-color .22s ease,
            box-shadow .22s ease;
        }

        .settings-card:hover {
          border-color: rgba(168,85,247,.25);
          box-shadow: 0 10px 30px rgba(0,0,0,.16);
        }

        /* =================================================
           CARD LEFT
        ================================================= */

        .settings-card-info {
          display: flex;
          align-items: flex-start;
          gap: 14px;
          padding: 20px;
          border-right: 1px solid var(--border);
        }

        .settings-icon {
          width: 54px;
          height: 54px;
          flex-shrink: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          color: #c084fc;
          background: rgba(168,85,247,.11);
          border: 1px solid rgba(168,85,247,.24);
          border-radius: 50%;
        }

        .settings-card-title {
          margin: 2px 0 0;
          font-size: 16px;
          font-weight: 700;
          line-height: 1.3;
        }

        .settings-card-description {
          margin: 8px 0 0;
          max-width: 180px;
          color: var(--text-secondary);
          font-size: 12px;
          line-height: 1.55;
        }

        /* =================================================
           CARD CONTENT
        ================================================= */

        .settings-card-content {
          min-width: 0;
          padding: 18px 20px;
        }

        /* =================================================
           PROFILE
        ================================================= */

        .profile-content {
          display: grid;
          grid-template-columns: minmax(0, 1fr) auto;
          align-items: center;
          gap: 22px;
        }

        .profile-details {
          display: flex;
          flex-direction: column;
        }

        .profile-row {
          display: grid;
          grid-template-columns: 180px minmax(0, 1fr);
          align-items: center;
          min-height: 43px;
          border-bottom: 1px solid var(--border);
        }

        .profile-row:last-child {
          border-bottom: 0;
        }

        .profile-label {
          color: var(--text-primary);
          font-size: 13px;
          font-weight: 550;
        }

        .profile-value {
          color: var(--text-primary);
          font-size: 13px;
        }

        .settings-outline-button {
          height: 42px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          padding: 0 17px;
          border: 1px solid rgba(168,85,247,.55);
          background: transparent;
          color: #c084fc;
          border-radius: 8px;
          font-family: inherit;
          font-size: 12px;
          font-weight: 600;
          cursor: pointer;
          transition: .22s ease;
          white-space: nowrap;
        }

        .settings-outline-button:hover {
          background: rgba(168,85,247,.09);
          border-color: rgba(168,85,247,.8);
          transform: translateY(-1px);
        }

        /* =================================================
           PREFERENCES
        ================================================= */

        .settings-preference-row {
          display: grid;
          grid-template-columns: 230px minmax(0, 1fr);
          align-items: center;
          min-height: 52px;
          border-bottom: 1px solid var(--border);
        }

        .settings-preference-row:last-child {
          border-bottom: 0;
        }

        .preference-label {
          color: var(--text-primary);
          font-size: 13px;
          font-weight: 550;
        }

        .settings-select-wrapper {
          position: relative;
          display: flex;
          align-items: center;
        }

        .settings-select-wrapper svg {
          position: absolute;
          right: 7px;
          pointer-events: none;
          color: var(--text-secondary);
        }

        .settings-select {
          width: 100%;
          height: 40px;
          padding: 0 32px 0 0;
          border: 0;
          outline: 0;
          background: transparent;
          color: var(--text-primary);
          font-family: inherit;
          font-size: 13px;
          cursor: pointer;
          appearance: none;
        }

        .settings-select option {
          background: var(--bg-card);
          color: var(--text-primary);
        }

        /* =================================================
           SAVE BUTTON
        ================================================= */

        .settings-save-row {
          display: flex;
          justify-content: flex-end;
          padding-top: 15px;
        }

        .settings-save-button {
          height: 40px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          padding: 0 16px;
          border: 1px solid rgba(168,85,247,.52);
          background: transparent;
          color: #c084fc;
          border-radius: 8px;
          font-family: inherit;
          font-size: 12px;
          font-weight: 600;
          cursor: pointer;
          transition: .22s ease;
        }

        .settings-save-button:hover {
          background: rgba(168,85,247,.09);
          border-color: rgba(168,85,247,.8);
          transform: translateY(-1px);
        }

        .settings-save-button:disabled {
          opacity: .55;
          cursor: not-allowed;
          transform: none;
        }

        /* =================================================
           NOTIFICATIONS
        ================================================= */

        .notification-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 20px;
          min-height: 55px;
          border-bottom: 1px solid var(--border);
        }

        .notification-row:last-of-type {
          border-bottom: 0;
        }

        .notification-title {
          color: var(--text-primary);
          font-size: 13px;
          font-weight: 550;
        }

        .notification-description {
          margin-top: 4px;
          color: var(--text-secondary);
          font-size: 11px;
        }

        /* =================================================
           TOGGLE
        ================================================= */

        .settings-toggle {
          position: relative;
          width: 43px;
          height: 24px;
          flex-shrink: 0;
          padding: 0;
          border: 0;
          border-radius: 999px;
          background: var(--bg-input);
          border: 1px solid var(--border);
          cursor: pointer;
          transition: .22s ease;
        }

        .settings-toggle.active {
          background: #9333ea;
          border-color: #a855f7;
        }

        .settings-toggle-knob {
          position: absolute;
          top: 3px;
          left: 3px;
          width: 16px;
          height: 16px;
          border-radius: 50%;
          background: #d4d4d8;
          transition: .22s ease;
        }

        .settings-toggle.active .settings-toggle-knob {
          transform: translateX(19px);
          background: #ffffff;
        }

        /* =================================================
           UPDATE
        ================================================= */

        .update-content {
          display: grid;
          grid-template-columns: minmax(0, 1fr) auto;
          align-items: center;
          gap: 20px;
        }

        .update-main {
          min-width: 0;
        }

        .update-version {
          display: flex;
          align-items: center;
          gap: 9px;
        }

        .update-badge {
          padding: 4px 8px;
          border-radius: 5px;
          background: #9333ea;
          color: white;
          font-size: 10px;
          font-weight: 700;
        }

        .update-version-text {
          color: var(--text-primary);
          font-size: 13px;
          font-weight: 650;
        }

        .update-description {
          margin-top: 9px;
          color: var(--text-primary);
          font-size: 12px;
        }

        .update-date {
          margin-top: 11px;
          display: flex;
          align-items: center;
          gap: 7px;
          color: var(--text-secondary);
          font-size: 11px;
        }

        /* =================================================
           ACCOUNT
        ================================================= */

        .account-content {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 20px;
        }

        .account-title {
          color: var(--text-primary);
          font-size: 13px;
          font-weight: 600;
        }

        .account-description {
          margin-top: 5px;
          color: var(--text-secondary);
          font-size: 11px;
        }

        .logout-button {
          height: 42px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          padding: 0 17px;
          border: 1px solid rgba(239,68,68,.65);
          background: transparent;
          color: #ef4444;
          border-radius: 8px;
          font-family: inherit;
          font-size: 12px;
          font-weight: 600;
          cursor: pointer;
          transition: .22s ease;
          white-space: nowrap;
        }

        .logout-button:hover {
          background: rgba(239,68,68,.08);
          border-color: #ef4444;
          transform: translateY(-1px);
        }

        /* =================================================
           LOADING
        ================================================= */

        .settings-loading {
          display: flex;
          align-items: center;
          justify-content: center;
          min-height: 250px;
          color: var(--text-secondary);
          font-size: 13px;
        }

        .settings-loading-icon {
          margin-right: 10px;
          animation: settingsSpin .8s linear infinite;
        }

        /* =================================================
           RESPONSIVE
        ================================================= */

        @media (max-width: 950px) {
          .settings-card {
            grid-template-columns: 1fr;
          }

          .settings-card-info {
            border-right: 0;
            border-bottom: 1px solid var(--border);
          }

          .settings-card-description {
            max-width: none;
          }

          .profile-content {
            grid-template-columns: 1fr;
          }

          .profile-row {
            grid-template-columns: 140px minmax(0, 1fr);
          }

          .settings-preference-row {
            grid-template-columns: 180px minmax(0, 1fr);
          }
        }

        @media (max-width: 700px) {
          .settings-page {
            padding: 18px;
          }

          .settings-title {
            font-size: 23px;
          }

          .settings-preference-row {
            grid-template-columns: 1fr;
            padding: 9px 0;
            gap: 2px;
          }

          .profile-row {
            grid-template-columns: 1fr;
            padding: 8px 0;
            gap: 3px;
          }

          .update-content {
            grid-template-columns: 1fr;
          }

          .account-content {
            align-items: flex-start;
            flex-direction: column;
          }

          .notification-row {
            min-height: 65px;
          }
        }

      `}</style>

      {/* =====================================================
          HEADER
      ===================================================== */}

      <div className="settings-header">
        <h1 className="settings-title">Settings</h1>

        <p className="settings-subtitle">
          Manage your account and application settings
        </p>
      </div>

      {/* =====================================================
          MESSAGE
      ===================================================== */}

      {message && (
        <div className="settings-message">
          {message}
        </div>
      )}

      {loading ? (
        <div className="settings-loading">
          Loading your settings...
        </div>
      ) : (
        <>
          {/* =================================================
              PROFILE
          ================================================= */}

          <section className="settings-card">
            <div className="settings-card-info">
              <div className="settings-icon">
                <Icon type="user" size={25} />
              </div>

              <div>
                <h2 className="settings-card-title">
                  Profile
                </h2>

                <p className="settings-card-description">
                  Manage your profile information
                </p>
              </div>
            </div>

            <div className="settings-card-content">
              <div className="profile-content">
                <div className="profile-details">
                  <div className="profile-row">
                    <span className="profile-label">
                      Name
                    </span>

                    <span className="profile-value">
                      {displayName}
                    </span>
                  </div>

                  <div className="profile-row">
                    <span className="profile-label">
                      Email
                    </span>

                    <span className="profile-value">
                      {displayEmail}
                    </span>
                  </div>

                  <div className="profile-row">
                    <span className="profile-label">
                      Role
                    </span>

                    <span className="profile-value">
                      {displayRole}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  className="settings-outline-button"
                  onClick={() =>
                    showMessage(
                      "Profile editing will be available here."
                    )
                  }
                >
                  <Icon type="edit" size={16} />
                  Edit Profile
                </button>
              </div>
            </div>
          </section>

          {/* =================================================
              PREFERENCES
          ================================================= */}

          <section className="settings-card">
            <div className="settings-card-info">
              <div className="settings-icon">
                <Icon type="settings" size={25} />
              </div>

              <div>
                <h2 className="settings-card-title">
                  Preferences
                </h2>

                <p className="settings-card-description">
                  Customize application preferences
                </p>
              </div>
            </div>

            <div className="settings-card-content">
              <div className="settings-preference-row">
                <span className="preference-label">
                  Theme
                </span>

                <div className="settings-select-wrapper">
                  <Icon type="sun" size={18} />

                  <select
                    className="settings-select"
                    value={theme}
                    onChange={(event) =>
                      setTheme(event.target.value)
                    }
                  >
                    <option>Dark</option>
                    <option>Light</option>
                  </select>

                  <Icon type="chevron" size={15} />
                </div>
              </div>

              <div className="settings-preference-row">
                <span className="preference-label">
                  Language
                </span>

                <div className="settings-select-wrapper">
                  <select
                    className="settings-select"
                    value={language}
                    onChange={(event) =>
                      setLanguage(event.target.value)
                    }
                  >
                    <option>English</option>
                    <option>Hindi</option>
                    <option>Marathi</option>
                  </select>

                  <Icon type="chevron" size={15} />
                </div>
              </div>

              <div className="settings-preference-row">
                <span className="preference-label">
                  Currency
                </span>

                <div className="settings-select-wrapper">
                  <select
                    className="settings-select"
                    value={currency}
                    onChange={(event) =>
                      setCurrency(event.target.value)
                    }
                  >
                    <option>
                      BCC (Blue Carbon Credit)
                    </option>
                    <option>INR (Indian Rupee)</option>
                    <option>USD (US Dollar)</option>
                  </select>

                  <Icon type="chevron" size={15} />
                </div>
              </div>

              <div className="settings-save-row">
                <button
                  type="button"
                  className="settings-save-button"
                  onClick={savePreferences}
                  disabled={savingPreferences}
                >
                  <Icon type="save" size={16} />

                  {savingPreferences
                    ? "Saving..."
                    : "Save Preferences"}
                </button>
              </div>
            </div>
          </section>

          {/* =================================================
              NOTIFICATIONS
          ================================================= */}

          <section className="settings-card">
            <div className="settings-card-info">
              <div className="settings-icon">
                <Icon type="bell" size={25} />
              </div>

              <div>
                <h2 className="settings-card-title">
                  Notifications
                </h2>

                <p className="settings-card-description">
                  Manage how you get notified
                </p>
              </div>
            </div>

            <div className="settings-card-content">
              <div className="notification-row">
                <div>
                  <div className="notification-title">
                    Email Notifications
                  </div>

                  <div className="notification-description">
                    Receive notifications via email
                  </div>
                </div>

                <Toggle
                  checked={emailNotifications}
                  onChange={setEmailNotifications}
                />
              </div>

              <div className="notification-row">
                <div>
                  <div className="notification-title">
                    Transaction Alerts
                  </div>

                  <div className="notification-description">
                    Get notified about transactions
                  </div>
                </div>

                <Toggle
                  checked={transactionAlerts}
                  onChange={setTransactionAlerts}
                />
              </div>

              <div className="notification-row">
                <div>
                  <div className="notification-title">
                    System Updates
                  </div>

                  <div className="notification-description">
                    Receive system and update alerts
                  </div>
                </div>

                <Toggle
                  checked={systemUpdates}
                  onChange={setSystemUpdates}
                />
              </div>

              <div className="settings-save-row">
                <button
                  type="button"
                  className="settings-save-button"
                  onClick={saveNotifications}
                  disabled={savingNotifications}
                >
                  <Icon type="save" size={16} />

                  {savingNotifications
                    ? "Saving..."
                    : "Save Settings"}
                </button>
              </div>
            </div>
          </section>

          {/* =================================================
              LATEST UPDATE
          ================================================= */}

          <section className="settings-card">
            <div className="settings-card-info">
              <div className="settings-icon">
                <Icon type="clock" size={25} />
              </div>

              <div>
                <h2 className="settings-card-title">
                  Latest Update
                </h2>

                <p className="settings-card-description">
                  Check what's new in the system
                </p>
              </div>
            </div>

            <div className="settings-card-content">
              <div className="update-content">
                <div className="update-main">
                  <div className="update-version">
                    <span className="update-badge">
                      NEW
                    </span>

                    <span className="update-version-text">
                      Version 1.2.0
                    </span>
                  </div>

                  <div className="update-description">
                    Improved credit tracking, enhanced
                    reports and bug fixes.
                  </div>

                  <div className="update-date">
                    <Icon type="calendar" size={15} />
                    01 May 2026, 10:30 AM
                  </div>
                </div>

                <button
                  type="button"
                  className="settings-outline-button"
                  onClick={() =>
                    showMessage(
                      "You are viewing the latest system update."
                    )
                  }
                >
                  View Updates
                </button>
              </div>
            </div>
          </section>

          {/* =================================================
              ACCOUNT
          ================================================= */}

          <section className="settings-card">
            <div className="settings-card-info">
              <div className="settings-icon">
                <Icon type="logout" size={25} />
              </div>

              <div>
                <h2 className="settings-card-title">
                  Account
                </h2>

                <p className="settings-card-description">
                  Manage your account
                </p>
              </div>
            </div>

            <div className="settings-card-content">
              <div className="account-content">
                <div>
                  <div className="account-title">
                    Logout
                  </div>

                  <div className="account-description">
                    Sign out from your account
                  </div>
                </div>

                <button
                  type="button"
                  className="logout-button"
                  onClick={handleLogout}
                >
                  <Icon type="logout" size={16} />
                  Logout
                </button>
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
}