import React, { useEffect, useMemo, useState } from "react"
import { supabase } from "../supabaseClient"

const BACKEND_URL = "http://127.0.0.1:5000"

/* =========================================================
   ICONS
========================================================= */

function Icon({ name, size = 20 }) {
  const common = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.7,
    strokeLinecap: "round",
    strokeLinejoin: "round",
  }

  switch (name) {
    case "cube":
      return (
        <svg {...common}>
          <path d="m12 2 8.5 4.8v10.4L12 22l-8.5-4.8V6.8L12 2Z" />
          <path d="M3.5 6.8 12 12l8.5-5.2" />
          <path d="M12 12v10" />
        </svg>
      )

    case "chart":
      return (
        <svg {...common}>
          <path d="M4 19V5" />
          <path d="M4 19h16" />
          <path d="m7 15 3-4 3 2 5-7" />
          <path d="M15 6h3v3" />
        </svg>
      )

    case "network":
      return (
        <svg {...common}>
          <circle cx="5" cy="12" r="2.5" />
          <circle cx="19" cy="6" r="2.5" />
          <circle cx="19" cy="18" r="2.5" />
          <circle cx="12" cy="12" r="2.5" />
          <path d="m7.2 11 2.5-1.2" />
          <path d="m14.2 10.8 2.5-3" />
          <path d="m14.3 13.2 2.5 3" />
        </svg>
      )

    case "shield":
      return (
        <svg {...common}>
          <path d="M12 3 20 6v5c0 5-3.2 8.7-8 10-4.8-1.3-8-5-8-10V6l8-3Z" />
          <path d="m8.5 12 2.3 2.3 4.8-5" />
        </svg>
      )

    case "clock":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="8.5" />
          <path d="M12 7v5l3 2" />
        </svg>
      )

    case "activity":
      return (
        <svg {...common}>
          <path d="M3 12h4l2-6 4 12 2-6h6" />
        </svg>
      )

    case "filter":
      return (
        <svg {...common}>
          <path d="M4 5h16" />
          <path d="M7 12h10" />
          <path d="M10 19h4" />
        </svg>
      )

    case "arrow":
      return (
        <svg {...common}>
          <path d="M5 12h13" />
          <path d="m13 6 6 6-6 6" />
        </svg>
      )

    case "external":
      return (
        <svg {...common}>
          <path d="M14 5h5v5" />
          <path d="m19 5-8 8" />
          <path d="M19 13v5a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5" />
        </svg>
      )

    case "refresh":
      return (
        <svg {...common}>
          <path d="M20 11a8 8 0 0 0-14-5L4 8" />
          <path d="M4 4v4h4" />
          <path d="M4 13a8 8 0 0 0 14 5l2-2" />
          <path d="M20 20v-4h-4" />
        </svg>
      )

    case "check":
      return (
        <svg {...common}>
          <path d="m5 12 4 4L19 6" />
        </svg>
      )

    case "transfer":
      return (
        <svg {...common}>
          <path d="M4 8h13" />
          <path d="m14 5 3 3-3 3" />
          <path d="M20 16H7" />
          <path d="m10 13-3 3 3 3" />
        </svg>
      )

    case "retire":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="8.5" />
          <path d="M8 12h8" />
        </svg>
      )

    case "issue":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="8.5" />
          <path d="M12 8v8" />
          <path d="M8 12h8" />
        </svg>
      )

    default:
      return null
  }
}

/* =========================================================
   HELPERS
========================================================= */

function shorten(value, left = 7, right = 5) {
  if (!value) return "—"

  const text = String(value)

  if (text.length <= left + right + 3) {
    return text
  }

  return `${text.slice(0, left)}...${text.slice(-right)}`
}

function formatNumber(value) {
  if (
    value === null ||
    value === undefined ||
    value === ""
  ) {
    return "—"
  }

  const number = Number(value)

  if (!Number.isFinite(number)) {
    return "—"
  }

  return new Intl.NumberFormat("en-IN").format(number)
}

/*
  Handles:
  - ISO date
  - Unix seconds
  - Unix milliseconds
  - numeric timestamp strings
*/
function parseTimestamp(value) {
  if (
    value === null ||
    value === undefined ||
    value === ""
  ) {
    return null
  }

  if (typeof value === "number") {
    const ms =
      value < 100000000000
        ? value * 1000
        : value

    const date = new Date(ms)

    return Number.isNaN(date.getTime())
      ? null
      : date
  }

  const text = String(value).trim()

  if (/^\d+$/.test(text)) {
    const numeric = Number(text)

    const ms =
      numeric < 100000000000
        ? numeric * 1000
        : numeric

    const date = new Date(ms)

    return Number.isNaN(date.getTime())
      ? null
      : date
  }

  const date = new Date(text)

  return Number.isNaN(date.getTime())
    ? null
    : date
}

function formatTime(value) {
  const date = parseTimestamp(value)

  if (!date) {
    return "—"
  }

  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  })
}

function formatRelativeTime(value) {
  const date = parseTimestamp(value)

  if (!date) {
    return "Recent"
  }

  const diff =
    Date.now() - date.getTime()

  if (diff < 0) {
    return "Just now"
  }

  const seconds = Math.floor(diff / 1000)

  if (seconds < 5) {
    return "Just now"
  }

  if (seconds < 60) {
    return `${seconds} sec ago`
  }

  const minutes = Math.floor(seconds / 60)

  if (minutes < 60) {
    return `${minutes} min ago`
  }

  const hours = Math.floor(minutes / 60)

  if (hours < 24) {
    return `${hours} hr ago`
  }

  const days = Math.floor(hours / 24)

  return `${days} day${days > 1 ? "s" : ""} ago`
}

function getActivityType(item) {
  const type = String(
    item?.type ||
      item?.transaction_type ||
      item?.action ||
      ""
  ).toLowerCase()

  if (
    type.includes("issue") ||
    type.includes("mint")
  ) {
    return "Issue"
  }

  if (
    type.includes("retire") ||
    type.includes("burn")
  ) {
    return "Retire"
  }

  if (type.includes("transfer")) {
    return "Transfer"
  }

  return item?.type || "Transaction"
}

function getActivityTimestamp(item) {
  return (
    item?.timestamp ||
    item?.created_at ||
    item?.date ||
    item?.time ||
    item?.block_timestamp ||
    item?.blockTime ||
    null
  )
}

function getActivityHash(item) {
  return (
    item?.tx_hash ||
    item?.transaction_hash ||
    item?.hash ||
    item?.txHash ||
    ""
  )
}

function getActivityAmount(item) {
  return (
    item?.amount ??
    item?.amount_bcc ??
    item?.value ??
    item?.credits ??
    0
  )
}

function getActivityFrom(item) {
  return (
    item?.from ||
    item?.from_address ||
    item?.sender ||
    "System"
  )
}

function getActivityTo(item) {
  return (
    item?.to ||
    item?.to_address ||
    item?.recipient ||
    "—"
  )
}

function getActivityBlock(item) {
  return (
    item?.block_number ??
    item?.blockNumber ??
    item?.block ??
    null
  )
}

function getActivityStatus(item) {
  const type = getActivityType(item)

  if (type === "Retire") {
    return "Retired"
  }

  return "Confirmed"
}

/* =========================================================
   3D BLOCKCHAIN NETWORK GRAPHIC
========================================================= */

function NetworkGraphic() {
  const nodes = [
    { x: 92, y: 72 },
    { x: 220, y: 38 },
    { x: 348, y: 72 },
    { x: 58, y: 154 },
    { x: 382, y: 154 },
    { x: 130, y: 228 },
    { x: 310, y: 228 },
  ]

  const Cube = ({
    x,
    y,
    scale = 1,
  }) => {
    return (
      <g
        transform={`translate(${x} ${y}) scale(${scale})`}
      >
        {/* Glow behind cube */}
        <circle
          cx="0"
          cy="0"
          r="30"
          fill="url(#nodeGlow)"
        />

        {/* Cube top */}
        <path
          d="
            M 0 -18
            L 16 -9
            L 0 1
            L -16 -9
            Z
          "
          fill="url(#cubeTop)"
          stroke="#d8b4fe"
          strokeWidth="0.9"
        />

        {/* Cube left */}
        <path
          d="
            M -16 -9
            L 0 1
            L 0 20
            L -16 11
            Z
          "
          fill="url(#cubeLeft)"
          stroke="#a855f7"
          strokeWidth="0.9"
        />

        {/* Cube right */}
        <path
          d="
            M 0 1
            L 16 -9
            L 16 11
            L 0 20
            Z
          "
          fill="url(#cubeRight)"
          stroke="#c084fc"
          strokeWidth="0.9"
        />

        {/* Highlight */}
        <path
          d="
            M 0 -13
            L 10 -7
            L 0 -1
            L -10 -7
            Z
          "
          fill="rgba(255,255,255,0.10)"
        />
      </g>
    )
  }

  return (
    <div className="br-network-graphic">
      <svg
        viewBox="0 0 440 280"
        className="br-network-svg"
        preserveAspectRatio="xMidYMid meet"
      >
        <defs>

          {/* Main network glow */}
          <radialGradient id="networkGlow">
            <stop
              offset="0%"
              stopColor="#a855f7"
              stopOpacity="0.40"
            />
            <stop
              offset="40%"
              stopColor="#8b5cf6"
              stopOpacity="0.17"
            />
            <stop
              offset="100%"
              stopColor="#7c3aed"
              stopOpacity="0"
            />
          </radialGradient>

          {/* Node glow */}
          <radialGradient id="nodeGlow">
            <stop
              offset="0%"
              stopColor="#c084fc"
              stopOpacity="0.38"
            />
            <stop
              offset="100%"
              stopColor="#a855f7"
              stopOpacity="0"
            />
          </radialGradient>

          {/* Cube top */}
          <linearGradient
            id="cubeTop"
            x1="0"
            y1="0"
            x2="1"
            y2="1"
          >
            <stop
              offset="0%"
              stopColor="#e9d5ff"
              stopOpacity="0.95"
            />
            <stop
              offset="100%"
              stopColor="#8b5cf6"
              stopOpacity="0.58"
            />
          </linearGradient>

          {/* Cube left */}
          <linearGradient
            id="cubeLeft"
            x1="0"
            y1="0"
            x2="1"
            y2="1"
          >
            <stop
              offset="0%"
              stopColor="#a78bfa"
              stopOpacity="0.82"
            />
            <stop
              offset="100%"
              stopColor="#4c1d95"
              stopOpacity="0.72"
            />
          </linearGradient>

          {/* Cube right */}
          <linearGradient
            id="cubeRight"
            x1="0"
            y1="0"
            x2="1"
            y2="1"
          >
            <stop
              offset="0%"
              stopColor="#d8b4fe"
              stopOpacity="0.88"
            />
            <stop
              offset="100%"
              stopColor="#6d28d9"
              stopOpacity="0.72"
            />
          </linearGradient>

          {/* Shield */}
          <linearGradient
            id="shieldGradient"
            x1="0"
            y1="0"
            x2="1"
            y2="1"
          >
            <stop
              offset="0%"
              stopColor="#f3e8ff"
            />
            <stop
              offset="40%"
              stopColor="#c084fc"
            />
            <stop
              offset="100%"
              stopColor="#7c3aed"
            />
          </linearGradient>

          {/* Glow filter */}
          <filter
            id="softGlow"
            x="-100%"
            y="-100%"
            width="300%"
            height="300%"
          >
            <feGaussianBlur
              stdDeviation="6"
              result="blur"
            />

            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>

          <filter
            id="smallGlow"
            x="-100%"
            y="-100%"
            width="300%"
            height="300%"
          >
            <feGaussianBlur
              stdDeviation="2"
              result="blur"
            />

            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Background glow */}
        <ellipse
          cx="220"
          cy="145"
          rx="190"
          ry="115"
          fill="url(#networkGlow)"
        />

        {/* Outer network ring */}
        <ellipse
          cx="220"
          cy="145"
          rx="184"
          ry="108"
          fill="none"
          stroke="#a855f7"
          strokeOpacity="0.20"
          strokeWidth="1"
          strokeDasharray="3 7"
        />

        {/* Inner network ring */}
        <ellipse
          cx="220"
          cy="145"
          rx="146"
          ry="82"
          fill="none"
          stroke="#a855f7"
          strokeOpacity="0.14"
          strokeWidth="1"
          strokeDasharray="2 8"
        />

        {/* Lines from center to nodes */}
        {nodes.map((node, index) => (
          <g key={`center-line-${index}`}>
            <line
              x1="220"
              y1="145"
              x2={node.x}
              y2={node.y}
              stroke="#b56cff"
              strokeOpacity="0.58"
              strokeWidth="1.05"
              strokeDasharray="3 5"
            />

            <circle
              cx={(220 + node.x) / 2}
              cy={(145 + node.y) / 2}
              r="1.4"
              fill="#e9d5ff"
              filter="url(#smallGlow)"
            />
          </g>
        ))}

        {/* Connections between nodes */}
        {nodes.map((node, index) => {
          const next =
            nodes[(index + 1) % nodes.length]

          return (
            <line
              key={`outer-line-${index}`}
              x1={node.x}
              y1={node.y}
              x2={next.x}
              y2={next.y}
              stroke="#a855f7"
              strokeOpacity="0.35"
              strokeWidth="0.9"
              strokeDasharray="3 6"
            />
          )
        })}

        {/* Blockchain cubes */}
        {nodes.map((node, index) => (
          <Cube
            key={`cube-${index}`}
            x={node.x}
            y={node.y}
            scale={index === 1 ? 1.12 : 0.94}
          />
        ))}

        {/* Central glow */}
        <circle
          cx="220"
          cy="145"
          r="74"
          fill="url(#networkGlow)"
          filter="url(#softGlow)"
        />

        {/* Central dark circular body */}
        <circle
          cx="220"
          cy="145"
          r="50"
          fill="rgba(4,9,20,0.94)"
          stroke="#a855f7"
          strokeOpacity="0.56"
          strokeWidth="1"
        />

        <circle
          cx="220"
          cy="145"
          r="42"
          fill="rgba(168,85,247,0.08)"
          stroke="#c084fc"
          strokeOpacity="0.22"
          strokeWidth="1"
        />

        {/* Shield glow */}
        <path
          d="
            M220 108
            L249 120
            V142
            C249 163 238 178 220 185
            C202 178 191 163 191 142
            V120
            Z
          "
          fill="rgba(168,85,247,0.18)"
          filter="url(#softGlow)"
        />

        {/* Main shield */}
        <path
          d="
            M220 112
            L246 122
            V142
            C246 161 236 174 220 181
            C204 174 194 161 194 142
            V122
            Z
          "
          fill="rgba(9,14,26,0.94)"
          stroke="url(#shieldGradient)"
          strokeWidth="2"
        />

        {/* Shield inner */}
        <path
          d="
            M220 121
            L238 128
            V142
            C238 155 231 165 220 170
            C209 165 202 155 202 142
            V128
            Z
          "
          fill="rgba(168,85,247,0.12)"
          stroke="#a855f7"
          strokeOpacity="0.48"
          strokeWidth="1"
        />

        {/* Shield check */}
        <path
          d="M209 144 L217 152 L233 135"
          fill="none"
          stroke="#e9d5ff"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          filter="url(#smallGlow)"
        />
      </svg>
    </div>
  )
}

/* =========================================================
   MAIN COMPONENT
========================================================= */

export default function BlockchainRegistry() {
  const [activities, setActivities] = useState([])

  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)

  const [error, setError] = useState("")

  const [network, setNetwork] = useState({
    active: false,
    balance: 0,
  })

  /* =======================================================
     AUTH
  ======================================================= */

  async function getAuthHeaders() {
    const { data } =
      await supabase.auth.getSession()

    const token =
      data?.session?.access_token

    if (!token) {
      throw new Error(
        "Authentication session not found."
      )
    }

    return {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    }
  }

  /* =======================================================
     LOAD BLOCKCHAIN DATA
  ======================================================= */

  async function loadRegistry(showRefresh = false) {
    try {
      if (showRefresh) {
        setRefreshing(true)
      } else {
        setLoading(true)
      }

      setError("")

      const headers =
        await getAuthHeaders()

      const [
        dashboardResponse,
        activityResponse,
      ] = await Promise.all([
        fetch(
          `${BACKEND_URL}/api/blockchain/dashboard`,
          {
            headers,
          }
        ),

        fetch(
          `${BACKEND_URL}/api/blockchain/activity`,
          {
            headers,
          }
        ),
      ])

      if (!dashboardResponse.ok) {
        throw new Error(
          "Blockchain dashboard could not be loaded."
        )
      }

      if (!activityResponse.ok) {
        throw new Error(
          "Blockchain activity could not be loaded."
        )
      }

      const dashboard =
        await dashboardResponse.json()

      const activityData =
        await activityResponse.json()

      const activityList =
        Array.isArray(activityData)
          ? activityData
          : Array.isArray(
                activityData?.activities
              )
            ? activityData.activities
            : Array.isArray(
                  activityData?.transactions
                )
              ? activityData.transactions
              : []

      const sorted =
        [...activityList].sort(
          (a, b) => {
            const aTime =
              parseTimestamp(
                getActivityTimestamp(a)
              )?.getTime() || 0

            const bTime =
              parseTimestamp(
                getActivityTimestamp(b)
              )?.getTime() || 0

            return bTime - aTime
          }
        )

      setActivities(sorted)

      setNetwork({
        active: true,

        balance:
          dashboard?.balance ??
          dashboard?.balance_bcc ??
          dashboard?.data?.balance ??
          0,
      })
    } catch (err) {
      console.error(
        "Blockchain registry error:",
        err
      )

      setError(
        err?.message ||
          "Unable to connect to the blockchain backend."
      )

      setNetwork((prev) => ({
        ...prev,
        active: false,
      }))
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  useEffect(() => {
    loadRegistry(false)
  }, [])

  /* =======================================================
     STATISTICS
  ======================================================= */

  const stats = useMemo(() => {
    let issued = 0
    let retired = 0
    let transferred = 0

    activities.forEach((item) => {
      const type =
        getActivityType(item)

      const amount =
        Math.abs(
          Number(
            getActivityAmount(item)
          ) || 0
        )

      if (type === "Issue") {
        issued += amount
      }

      if (type === "Retire") {
        retired += amount
      }

      if (type === "Transfer") {
        transferred += amount
      }
    })

    return {
      issued,
      retired,
      transferred,
    }
  }, [activities])

  /* =======================================================
     RECENT BLOCKS
  ======================================================= */

  const recentBlocks = useMemo(() => {
    return activities.slice(0, 5)
  }, [activities])

  const recentTransactions =
    useMemo(() => {
      return activities.slice(0, 5)
    }, [activities])

  const latestBlock =
    activities.reduce(
      (max, item) => {
        const block =
          Number(
            getActivityBlock(item)
          ) || 0

        return block > max
          ? block
          : max
      },
      0
    )

  const totalTransactions =
    activities.length

  /* =======================================================
     UI
  ======================================================= */

  return (
    <div className="blockchain-registry-page">

      <style>{`

        /* ===================================================
           PAGE
        =================================================== */

        .blockchain-registry-page {
          width: 100%;
          min-height: 100%;
          color: var(--text-primary, #f8fafc);
          animation: brPageIn 0.45s ease both;
        }

        @keyframes brPageIn {
          from {
            opacity: 0;
            transform: translateY(8px);
          }

          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        @keyframes brSpin {
          to {
            transform: rotate(360deg);
          }
        }

        @keyframes brPulse {
          0%,
          100% {
            opacity: 1;
            transform: scale(1);
          }

          50% {
            opacity: 0.55;
            transform: scale(0.86);
          }
        }

        /* ===================================================
           HEADER
        =================================================== */

        .br-header {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 20px;
          margin-bottom: 24px;
        }

        .br-title {
          margin: 0;
          font-size: 30px;
          line-height: 1.2;
          font-weight: 700;
          letter-spacing: -0.5px;
        }

        .br-subtitle {
          margin: 7px 0 0;
          color: var(--text-secondary, #94a3b8);
          font-size: 14px;
        }

        .br-refresh-btn {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 10px 14px;
          border-radius: 9px;

          border: 1px solid
            var(
              --border,
              rgba(148, 163, 184, 0.16)
            );

          background:
            rgba(15, 23, 42, 0.7);

          color:
            var(
              --text-secondary,
              #cbd5e1
            );

          cursor: pointer;

          transition:
            all 0.2s ease;

          font-size: 13px;
        }

        .br-refresh-btn:hover {
          color: #fff;

          border-color:
            rgba(168, 85, 247, 0.45);

          background:
            rgba(168, 85, 247, 0.08);

          transform:
            translateY(-1px);
        }

        .br-refresh-btn:disabled {
          opacity: 0.65;
          cursor: default;
        }

        .br-refresh-btn.spinning svg {
          animation:
            brSpin
            0.8s
            linear
            infinite;
        }

        /* ===================================================
           ERROR
        =================================================== */

        .br-alert {
          margin-bottom: 18px;
          padding: 11px 14px;

          border-radius: 9px;

          border:
            1px solid
            rgba(239, 68, 68, 0.25);

          background:
            rgba(239, 68, 68, 0.07);

          color: #fca5a5;

          font-size: 13px;
        }

        /* ===================================================
           GENERAL CARD
        =================================================== */

        .br-card {
          border:
            1px solid
            var(
              --border,
              rgba(148, 163, 184, 0.13)
            );

          background:
            linear-gradient(
              145deg,
              rgba(15, 23, 42, 0.78),
              rgba(2, 8, 18, 0.84)
            );

          border-radius: 12px;

          box-shadow:
            0 10px 35px
              rgba(0, 0, 0, 0.18),

            inset 0 1px 0
              rgba(255, 255, 255, 0.015);
        }

        /* ===================================================
           STAT CARDS
        =================================================== */

        .br-stat-grid {
          display: grid;

          grid-template-columns:
            repeat(
              3,
              minmax(0, 1fr)
            );

          gap: 16px;

          margin-bottom: 14px;
        }

        .br-stat-card {
          min-height: 126px;

          padding: 18px 20px;

          position: relative;

          overflow: hidden;

          transition:
            transform 0.2s ease,
            border-color 0.2s ease,
            box-shadow 0.2s ease;
        }

        .br-stat-card:hover {
          transform:
            translateY(-2px);

          border-color:
            rgba(168, 85, 247, 0.25);

          box-shadow:
            0 14px 38px
              rgba(0, 0, 0, 0.25),

            0 0 30px
              rgba(168, 85, 247, 0.035);
        }

        .br-stat-top {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          gap: 10px;
        }

        .br-stat-label {
          color: #cbd5e1;
          font-size: 13px;
          font-weight: 500;
        }

        .br-stat-value {
          margin-top: 8px;

          font-size: 28px;
          line-height: 1;

          font-weight: 700;

          letter-spacing: -0.5px;
        }

        .br-stat-meta {
          margin-top: 12px;
          font-size: 12px;
        }

        .br-stat-meta.purple {
          color: #c084fc;
        }

        .br-stat-meta.green {
          color: #4ade80;
        }

        .br-stat-meta.blue {
          color: #60a5fa;
        }

        .br-stat-icon {
          width: 42px;
          height: 42px;

          display: grid;
          place-items: center;

          border-radius: 10px;

          background:
            rgba(168, 85, 247, 0.08);

          color: #c084fc;

          border:
            1px solid
            rgba(168, 85, 247, 0.16);

          box-shadow:
            0 0 18px
              rgba(168, 85, 247, 0.04);
        }

        .br-stat-icon.green {
          color: #4ade80;

          background:
            rgba(34, 197, 94, 0.07);

          border-color:
            rgba(34, 197, 94, 0.13);
        }

        .br-stat-icon.blue {
          color: #60a5fa;

          background:
            rgba(59, 130, 246, 0.07);

          border-color:
            rgba(59, 130, 246, 0.13);
        }

        /* ===================================================
           MIDDLE SECTION
        =================================================== */

        .br-middle-grid {
          display: grid;

          grid-template-columns:
            minmax(0, 1.6fr)
            minmax(330px, 1fr);

          gap: 12px;

          margin-top: 12px;
          margin-bottom: 12px;
        }

        .br-network-card,
        .br-blocks-card {
          min-height: 300px;
        }

        /* ===================================================
           SECTION HEADER
        =================================================== */

        .br-section-header {
          padding: 17px 18px;

          display: flex;

          align-items: center;

          justify-content: space-between;

          gap: 12px;

          border-bottom:
            1px solid
            rgba(148, 163, 184, 0.08);
        }

        .br-section-title {
          margin: 0;

          font-size: 17px;

          font-weight: 600;
        }

        .br-view-btn {
          display: inline-flex;

          align-items: center;

          gap: 7px;

          padding: 8px 12px;

          border-radius: 8px;

          border:
            1px solid
            rgba(168, 85, 247, 0.35);

          color: #c084fc;

          background:
            rgba(168, 85, 247, 0.06);

          cursor: pointer;

          font-size: 12px;

          transition:
            all 0.2s ease;
        }

        .br-view-btn:hover {
          background:
            rgba(168, 85, 247, 0.12);

          border-color:
            rgba(168, 85, 247, 0.55);
        }

        /* ===================================================
           NETWORK STATUS
        =================================================== */

        .br-network-body {
          display: grid;

          grid-template-columns:
            minmax(0, 1fr)
            230px;

          min-height: 300px;
        }

        .br-network-graphic {
          min-height: 280px;

          height: 280px;

          display: flex;

          align-items: center;

          justify-content: center;

          position: relative;

          overflow: hidden;

          background:
            radial-gradient(
              ellipse at center,

              rgba(126, 34, 206, 0.10)
              0%,

              rgba(88, 28, 135, 0.035)
              38%,

              transparent
              70%
            );
        }

        .br-network-svg {
          width: 100%;

          max-width: 560px;

          height: 280px;

          overflow: visible;
        }

        /* ===================================================
           NETWORK INFO
        =================================================== */

        .br-network-info {
          padding:
            22px
            20px
            20px
            4px;

          display: flex;

          flex-direction: column;

          justify-content: center;

          gap: 18px;
        }

        .br-info-row {
          display: grid;

          grid-template-columns:
            40px 1fr;

          gap: 11px;

          align-items: center;
        }

        .br-info-icon {
          width: 38px;
          height: 38px;

          border-radius: 50%;

          display: grid;

          place-items: center;

          background:
            radial-gradient(
              circle,

              rgba(168, 85, 247, 0.18),

              rgba(168, 85, 247, 0.04)
              65%,

              transparent
              70%
            );

          color: #c084fc;

          border:
            1px solid
            rgba(168, 85, 247, 0.22);

          box-shadow:
            0 0 16px
              rgba(168, 85, 247, 0.08),

            inset 0 0 14px
              rgba(168, 85, 247, 0.04);

          position: relative;
        }

        .br-info-icon::after {
          content: "";

          position: absolute;

          inset: 4px;

          border-radius: 50%;

          border:
            1px solid
            rgba(168, 85, 247, 0.08);
        }

        .br-info-icon.green {
          background:
            radial-gradient(
              circle,

              rgba(34, 197, 94, 0.17),

              rgba(34, 197, 94, 0.035)
              65%,

              transparent
              70%
            );

          color: #4ade80;

          border-color:
            rgba(34, 197, 94, 0.20);

          box-shadow:
            0 0 16px
              rgba(34, 197, 94, 0.08),

            inset 0 0 14px
              rgba(34, 197, 94, 0.04);
        }

        .br-info-icon.blue {
          background:
            radial-gradient(
              circle,

              rgba(59, 130, 246, 0.17),

              rgba(59, 130, 246, 0.035)
              65%,

              transparent
              70%
            );

          color: #60a5fa;

          border-color:
            rgba(59, 130, 246, 0.20);

          box-shadow:
            0 0 16px
              rgba(59, 130, 246, 0.08),

            inset 0 0 14px
              rgba(59, 130, 246, 0.04);
        }

        .br-info-icon.yellow {
          background:
            radial-gradient(
              circle,

              rgba(234, 179, 8, 0.18),

              rgba(234, 179, 8, 0.035)
              65%,

              transparent
              70%
            );

          color: #facc15;

          border-color:
            rgba(234, 179, 8, 0.20);

          box-shadow:
            0 0 16px
              rgba(234, 179, 8, 0.08),

            inset 0 0 14px
              rgba(234, 179, 8, 0.04);
        }

        .br-info-label {
          color: #94a3b8;

          font-size: 12px;

          margin-bottom: 3px;
        }

        .br-info-value {
          color: #e2e8f0;

          font-size: 13px;

          font-weight: 500;
        }

        .br-info-value.green {
          color: #4ade80;
        }

        .br-info-value.purple {
          color: #c084fc;
        }

        .br-info-value.blue {
          color: #60a5fa;
        }

        .br-info-value.yellow {
          color: #facc15;
        }

        /* ===================================================
           RECENT BLOCKS
        =================================================== */

        .br-block-list {
          padding:
            4px
            14px
            9px;
        }

        .br-block-row {
          display: grid;

          grid-template-columns:
            60px
            1fr
            52px
            90px;

          align-items: center;

          gap: 8px;

          min-height: 46px;

          border-bottom:
            1px solid
            rgba(148, 163, 184, 0.07);

          font-size: 12px;
        }

        .br-block-row:last-child {
          border-bottom: none;
        }

        .br-block-number {
          color: #c084fc;

          font-weight: 500;
        }

        .br-block-time {
          color: #94a3b8;

          overflow: hidden;

          text-overflow: ellipsis;

          white-space: nowrap;
        }

        .br-block-txns {
          color: #cbd5e1;

          text-align: center;
        }

        .br-block-hash {
          display: flex;

          justify-content: flex-end;

          align-items: center;

          gap: 5px;

          color: #c084fc;

          min-width: 0;
        }

        .br-block-hash span {
          overflow: hidden;

          text-overflow: ellipsis;

          white-space: nowrap;
        }

        /* ===================================================
           TRANSACTIONS
        =================================================== */

        .br-transaction-card {
          overflow: hidden;
        }

        .br-transaction-subtitle {
          margin: 4px 0 0;

          color: #94a3b8;

          font-size: 12px;
        }

        .br-filter-group {
          display: flex;

          gap: 9px;

          align-items: center;
        }

        .br-filter-btn {
          display: inline-flex;

          align-items: center;

          gap: 7px;

          padding: 9px 13px;

          border-radius: 8px;

          border:
            1px solid
            rgba(148, 163, 184, 0.14);

          background:
            rgba(15, 23, 42, 0.6);

          color: #cbd5e1;

          font-size: 12px;

          cursor: pointer;
        }

        .br-table-wrap {
          width: 100%;

          overflow-x: auto;
        }

        .br-table {
          width: 100%;

          min-width: 900px;

          border-collapse: collapse;
        }

        .br-table th {
          text-align: left;

          padding:
            11px 18px;

          color: #94a3b8;

          font-size: 11px;

          font-weight: 500;

          border-bottom:
            1px solid
            rgba(148, 163, 184, 0.08);

          white-space: nowrap;
        }

        .br-table td {
          padding:
            12px 18px;

          color: #dbe4ee;

          font-size: 12px;

          border-bottom:
            1px solid
            rgba(148, 163, 184, 0.06);

          white-space: nowrap;
        }

        .br-table tbody tr {
          transition:
            background 0.18s ease;
        }

        .br-table tbody tr:hover {
          background:
            rgba(168, 85, 247, 0.035);
        }

        .br-hash {
          color: #c084fc;

          display: inline-flex;

          align-items: center;

          gap: 5px;
        }

        .br-type {
          display: inline-flex;

          align-items: center;

          gap: 7px;
        }

        .br-type-icon {
          width: 25px;
          height: 25px;

          display: grid;

          place-items: center;

          border-radius: 50%;
        }

        .br-type-icon.issue {
          color: #4ade80;

          background:
            rgba(34, 197, 94, 0.10);
        }

        .br-type-icon.transfer {
          color: #60a5fa;

          background:
            rgba(59, 130, 246, 0.10);
        }

        .br-type-icon.retire {
          color: #f87171;

          background:
            rgba(239, 68, 68, 0.10);
        }

        .br-amount.issue {
          color: #4ade80;

          font-weight: 600;
        }

        .br-amount.transfer {
          color: #60a5fa;

          font-weight: 500;
        }

        .br-amount.retire {
          color: #f87171;

          font-weight: 500;
        }

        .br-address {
          color: #cbd5e1;
        }

        .br-block-cell {
          color: #c084fc;
        }

        /* ===================================================
           STATUS
        =================================================== */

        .br-status {
          display: inline-flex;

          align-items: center;

          gap: 5px;

          padding:
            6px 10px;

          border-radius: 999px;

          font-size: 11px;

          font-weight: 500;
        }

        .br-status.confirmed {
          color: #4ade80;

          background:
            rgba(34, 197, 94, 0.09);
        }

        .br-status.retired {
          color: #f87171;

          background:
            rgba(239, 68, 68, 0.09);
        }

        .br-status-dot {
          width: 6px;
          height: 6px;

          border-radius: 50%;

          background:
            currentColor;

          animation:
            brPulse
            2s
            ease-in-out
            infinite;
        }

        /* ===================================================
           EMPTY / LOADING
        =================================================== */

        .br-empty {
          padding: 45px 20px;

          text-align: center;

          color: #64748b;

          font-size: 13px;
        }

        .br-loading {
          padding: 42px 20px;

          text-align: center;

          color: #94a3b8;

          font-size: 13px;
        }

        /* ===================================================
           FOOTER
        =================================================== */

        .br-footer-note {
          margin-top: 12px;

          display: flex;

          justify-content: space-between;

          gap: 12px;

          padding: 0 2px;

          color: #64748b;

          font-size: 11px;
        }

        .br-network-indicator {
          display: inline-flex;

          align-items: center;

          gap: 6px;
        }

        .br-network-dot {
          width: 7px;
          height: 7px;

          border-radius: 50%;

          background: #22c55e;

          box-shadow:
            0 0 10px
            rgba(34, 197, 94, 0.65);
        }

        .br-network-dot.offline {
          background: #ef4444;

          box-shadow:
            0 0 10px
            rgba(239, 68, 68, 0.5);
        }

        /* ===================================================
           RESPONSIVE
        =================================================== */

        @media (max-width: 1180px) {

          .br-middle-grid {
            grid-template-columns: 1fr;
          }

          .br-network-body {
            grid-template-columns:
              minmax(0, 1fr)
              240px;
          }
        }

        @media (max-width: 850px) {

          .br-stat-grid {
            grid-template-columns: 1fr;
          }

          .br-network-body {
            grid-template-columns: 1fr;
          }

          .br-network-info {
            padding:
              0
              20px
              22px;

            display: grid;

            grid-template-columns:
              repeat(2, 1fr);
          }
        }

        @media (max-width: 620px) {

          .br-header {
            flex-direction: column;
          }

          .br-title {
            font-size: 25px;
          }

          .br-network-info {
            grid-template-columns: 1fr;
          }

          .br-section-header {
            align-items: flex-start;

            flex-direction: column;
          }

          .br-filter-group {
            width: 100%;
          }

          .br-footer-note {
            flex-direction: column;
          }
        }

      `}</style>

      {/* =====================================================
          HEADER
      ===================================================== */}

      <div className="br-header">

        <div>
          <h1 className="br-title">
            Blockchain Registry
          </h1>

          <p className="br-subtitle">
            Blockchain records for carbon credit lifecycle
          </p>
        </div>

        <button
          className={`br-refresh-btn ${
            refreshing ? "spinning" : ""
          }`}
          onClick={() =>
            loadRegistry(true)
          }
          disabled={refreshing}
        >
          <Icon
            name="refresh"
            size={15}
          />

          Refresh
        </button>

      </div>

      {/* =====================================================
          ERROR
      ===================================================== */}

      {error && (
        <div className="br-alert">
          {error}
        </div>
      )}

      {/* =====================================================
          STAT CARDS
      ===================================================== */}

      <div className="br-stat-grid">

        {/* TOTAL BLOCKS */}

        <div className="br-card br-stat-card">

          <div className="br-stat-top">

            <div>
              <div className="br-stat-label">
                Total Blocks
              </div>

              <div className="br-stat-value">
                {latestBlock > 0
                  ? `#${formatNumber(
                      latestBlock
                    )}`
                  : "—"}
              </div>
            </div>

            <div className="br-stat-icon">
              <Icon
                name="cube"
                size={22}
              />
            </div>

          </div>

          <div className="br-stat-meta purple">
            {latestBlock > 0
              ? `Latest Block: #${formatNumber(
                  latestBlock
                )}`
              : "No block data available"}
          </div>

        </div>

        {/* TOTAL TRANSACTIONS */}

        <div className="br-card br-stat-card">

          <div className="br-stat-top">

            <div>
              <div className="br-stat-label">
                Total Transactions
              </div>

              <div className="br-stat-value">
                {loading
                  ? "..."
                  : formatNumber(
                      totalTransactions
                    )}
              </div>
            </div>

            <div className="br-stat-icon green">
              <Icon
                name="chart"
                size={22}
              />
            </div>

          </div>

          <div className="br-stat-meta green">
            Indexed transactions
          </div>

        </div>

        {/* REGISTRY NODES */}

        <div className="br-card br-stat-card">

          <div className="br-stat-top">

            <div>
              <div className="br-stat-label">
                Registry Nodes
              </div>

              <div className="br-stat-value">
                1
              </div>
            </div>

            <div className="br-stat-icon blue">
              <Icon
                name="network"
                size={22}
              />
            </div>

          </div>

          <div className="br-stat-meta blue">
            Local Hardhat Network
          </div>

        </div>

      </div>

      {/* =====================================================
          NETWORK + RECENT BLOCKS
      ===================================================== */}

      <div className="br-middle-grid">

        {/* NETWORK STATUS */}

        <section className="br-card br-network-card">

          <div className="br-section-header">

            <h2 className="br-section-title">
              Blockchain Network Status
            </h2>

          </div>

          <div className="br-network-body">

            <NetworkGraphic />

            <div className="br-network-info">

              {/* NETWORK */}

              <div className="br-info-row">

                <div className="br-info-icon green">
                  <Icon
                    name="shield"
                    size={17}
                  />
                </div>

                <div>

                  <div className="br-info-label">
                    Network Status
                  </div>

                  <div className="br-info-value green">
                    {network.active
                      ? "Active & Healthy"
                      : "Disconnected"}
                  </div>

                </div>

              </div>

              {/* BLOCKCHAIN */}

              <div className="br-info-row">

                <div className="br-info-icon">
                  <Icon
                    name="cube"
                    size={17}
                  />
                </div>

                <div>

                  <div className="br-info-label">
                    Blockchain
                  </div>

                  <div className="br-info-value purple">
                    Local Hardhat
                  </div>

                </div>

              </div>

              {/* BLOCK TIME */}

              <div className="br-info-row">

                <div className="br-info-icon blue">
                  <Icon
                    name="clock"
                    size={17}
                  />
                </div>

                <div>

                  <div className="br-info-label">
                    Block Time
                  </div>

                  <div className="br-info-value blue">
                    Local Network
                  </div>

                </div>

              </div>

              {/* INDEXED ACTIVITY */}

              <div className="br-info-row">

                <div className="br-info-icon yellow">
                  <Icon
                    name="activity"
                    size={17}
                  />
                </div>

                <div>

                  <div className="br-info-label">
                    Indexed Activity
                  </div>

                  <div className="br-info-value yellow">
                    {formatNumber(
                      totalTransactions
                    )}
                  </div>

                </div>

              </div>

              {/* BALANCE */}

              <div className="br-info-row">

                <div className="br-info-icon green">
                  <Icon
                    name="check"
                    size={17}
                  />
                </div>

                <div>

                  <div className="br-info-label">
                    Current Balance
                  </div>

                  <div className="br-info-value green">
                    {formatNumber(
                      network.balance
                    )}{" "}
                    BCC
                  </div>

                </div>

              </div>

            </div>

          </div>

        </section>

        {/* =================================================
            RECENT BLOCKS
        ================================================= */}

        <section className="br-card br-blocks-card">

          <div className="br-section-header">

            <h2 className="br-section-title">
              Recent Blocks
            </h2>

            <button className="br-view-btn">
              View All Blocks

              <Icon
                name="arrow"
                size={14}
              />
            </button>

          </div>

          <div className="br-block-list">

            {loading ? (
              <div className="br-loading">
                Loading blockchain activity...
              </div>
            ) : recentBlocks.length === 0 ? (
              <div className="br-empty">
                No blockchain activity available.
              </div>
            ) : (
              recentBlocks.map(
                (item, index) => {

                  const block =
                    getActivityBlock(
                      item
                    )

                  const timestamp =
                    getActivityTimestamp(
                      item
                    )

                  const hash =
                    getActivityHash(
                      item
                    )

                  return (
                    <div
                      className="br-block-row"
                      key={`${hash}-${index}`}
                    >

                      <span className="br-block-number">
                        {block !== null
                          ? `#${formatNumber(
                              block
                            )}`
                          : "Block"}
                      </span>

                      <span className="br-block-time">
                        {formatRelativeTime(
                          timestamp
                        )}
                      </span>

                      <span className="br-block-txns">
                        1 txn
                      </span>

                      <span className="br-block-hash">

                        <span>
                          {shorten(
                            hash,
                            7,
                            5
                          )}
                        </span>

                        <Icon
                          name="external"
                          size={12}
                        />

                      </span>

                    </div>
                  )
                }
              )
            )}

          </div>

        </section>

      </div>

      {/* =====================================================
          TRANSACTIONS
      ===================================================== */}

      <section className="br-card br-transaction-card">

        <div className="br-section-header">

          <div>

            <h2 className="br-section-title">
              Blockchain Transactions
            </h2>

            <p className="br-transaction-subtitle">
              Registry transactions recorded through the blockchain
            </p>

          </div>

          <div className="br-filter-group">

            <button className="br-filter-btn">

              <Icon
                name="filter"
                size={15}
              />

              Filter

            </button>

            <button className="br-view-btn">

              View All Transactions

              <Icon
                name="arrow"
                size={14}
              />

            </button>

          </div>

        </div>

        <div className="br-table-wrap">

          <table className="br-table">

            <thead>

              <tr>
                <th>Tx Hash</th>
                <th>Type</th>
                <th>Amount (BCC)</th>
                <th>From</th>
                <th>To</th>
                <th>Block</th>
                <th>Date &amp; Time</th>
                <th>Status</th>
              </tr>

            </thead>

            <tbody>

              {loading ? (

                <tr>

                  <td colSpan="8">

                    <div className="br-loading">
                      Loading blockchain transactions...
                    </div>

                  </td>

                </tr>

              ) : recentTransactions.length === 0 ? (

                <tr>

                  <td colSpan="8">

                    <div className="br-empty">
                      No blockchain transactions found.
                    </div>

                  </td>

                </tr>

              ) : (

                recentTransactions.map(
                  (item, index) => {

                    const type =
                      getActivityType(
                        item
                      )

                    const amount =
                      Number(
                        getActivityAmount(
                          item
                        )
                      ) || 0

                    const hash =
                      getActivityHash(
                        item
                      )

                    const from =
                      getActivityFrom(
                        item
                      )

                    const to =
                      getActivityTo(
                        item
                      )

                    const block =
                      getActivityBlock(
                        item
                      )

                    const timestamp =
                      getActivityTimestamp(
                        item
                      )

                    const status =
                      getActivityStatus(
                        item
                      )

                    const typeClass =
                      type.toLowerCase() ===
                      "issue"
                        ? "issue"
                        : type.toLowerCase() ===
                            "retire"
                          ? "retire"
                          : "transfer"

                    let displayAmount =
                      Math.abs(amount)

                    let amountPrefix = "+"

                    if (
                      typeClass ===
                      "retire"
                    ) {
                      amountPrefix = "-"
                    }

                    return (
                      <tr
                        key={`${hash}-${index}`}
                      >

                        {/* HASH */}

                        <td>

                          <span className="br-hash">

                            {shorten(
                              hash,
                              8,
                              5
                            )}

                            <Icon
                              name="external"
                              size={12}
                            />

                          </span>

                        </td>

                        {/* TYPE */}

                        <td>

                          <span className="br-type">

                            <span
                              className={`br-type-icon ${typeClass}`}
                            >

                              <Icon
                                name={
                                  typeClass ===
                                  "issue"
                                    ? "issue"
                                    : typeClass ===
                                        "retire"
                                      ? "retire"
                                      : "transfer"
                                }
                                size={13}
                              />

                            </span>

                            {type}

                          </span>

                        </td>

                        {/* AMOUNT */}

                        <td>

                          <span
                            className={`br-amount ${typeClass}`}
                          >
                            {amountPrefix}
                            {formatNumber(
                              displayAmount
                            )}
                          </span>

                        </td>

                        {/* FROM */}

                        <td>

                          <span className="br-address">

                            {from ===
                            "System"
                              ? "System"
                              : shorten(
                                  from
                                )}

                          </span>

                        </td>

                        {/* TO */}

                        <td>

                          <span className="br-address">

                            {to ===
                            "Retired"
                              ? "Retired"
                              : shorten(
                                  to
                                )}

                          </span>

                        </td>

                        {/* BLOCK */}

                        <td>

                          <span className="br-block-cell">

                            {block !==
                            null
                              ? `#${formatNumber(
                                  block
                                )}`
                              : "—"}

                          </span>

                        </td>

                        {/* DATE */}

                        <td>
                          {formatTime(
                            timestamp
                          )}
                        </td>

                        {/* STATUS */}

                        <td>

                          <span
                            className={`br-status ${
                              status ===
                              "Retired"
                                ? "retired"
                                : "confirmed"
                            }`}
                          >

                            <span className="br-status-dot" />

                            {status}

                          </span>

                        </td>

                      </tr>
                    )
                  }
                )
              )}

            </tbody>

          </table>

        </div>

      </section>

      {/* =====================================================
          FOOTER
      ===================================================== */}

      <div className="br-footer-note">

        <span>
          Blue Carbon MRV System
        </span>

        <span>
          Secured by Blockchain Technology
        </span>

        <span className="br-network-indicator">

          Network:

          <strong>
            {network.active
              ? " Local"
              : " Offline"}
          </strong>

          <span
            className={`br-network-dot ${
              network.active
                ? ""
                : "offline"
            }`}
          />

        </span>

      </div>

    </div>
  )
}