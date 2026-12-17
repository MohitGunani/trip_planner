export default function Alpine() {
  return (
    <svg
      className="scene"
      viewBox="0 0 1400 720"
      preserveAspectRatio="xMidYMax slice"
      aria-hidden
    >
      <defs>
        <linearGradient id="sky" x2="0" y2="1">
          <stop stopColor="#c1e5fa" />
          <stop offset=".6" stopColor="#fff5dd" />
        </linearGradient>
        <linearGradient id="mist">
          <stop stopColor="#eef9ff" />
          <stop offset=".38" stopColor="#eef9ff" stopOpacity=".95" />
          <stop offset=".68" stopColor="#eef9ff" stopOpacity="0" />
        </linearGradient>
        <path
          id="pine"
          d="M0 0l-12 29 6-3-13 26 9-4-16 29 22-5v10h8V72l22 5-16-29 9 4L6 26l6 3Z"
        />
      </defs>
      <path fill="url(#sky)" d="M0 0H1400V720H0Z" />
      <circle cx="1050" cy="200" r="85" fill="#ffcf80" />
      <path
        fill="#aecfe5"
        d="M0 430L770 221 880 290 977 220 1120 338 1320 150 1400 222V720H0Z"
      />
      <path
        fill="#679ac1"
        d="M450 530L864 161 922 215 955 207 1110 380 1210 294 1400 420V720H450Z"
      />
      <path
        fill="white"
        d="M666 338L864 161 922 215 955 207 1050 313 956 243 981 292 903 231 925 296 856 202 804 310 809 254Z"
      />
      <path
        fill="#39779e"
        d="M770 537L1084 258 1125 279 1193 177 1244 220 1271 217 1400 347V720H770Z"
      />
      <path
        fill="#eaf8ff"
        d="M770 537L1084 258 1125 279 1193 177 1244 220 1271 217 1382 330 1268 245 1290 290 1200 209 1240 331 1184 254 1100 415 1120 308 1053 386 1074 297Z"
      />
      {["#639abd", "#346f91", "#164966"].map((fill, j) => (
        <g key={fill} fill={fill}>
          {Array.from({ length: 100 }, (_, i) => (
            <use
              key={i}
              href="#pine"
              transform={`translate(${500 + i * 10} ${450 + j * 64 + 55 * Math.sin(i / 18 + j) - i * 0.94 - 30 * Math.sin(i * 77)}) scale(${0.6 + j * 0.45 + Math.sin(i) * 0.23} 2.5)`}
            />
          ))}
        </g>
      ))}
      <path fill="#e1f3ff" d="M0 510Q600 650 1080 487T1500 500V720H0Z" />
      <g transform="translate(1030 398)">
        <path fill="#914d38" d="M0 53L47 0H147L191 48V94L96 110 0 100Z" />
        <path fill="#512f30" d="M96 49H191V94L96 110Z" />
        <path fill="#62332a" d="M122 0V-29H138V20Z" />
        <path
          fill="white"
          stroke="#e6f7ff"
          strokeWidth="8"
          strokeLinejoin="round"
          d="M-9 54L43 -6H148L198 46 95 52 44 4Z"
        />
        {[14, 63, 113, 155].map((x) => (
          <rect
            key={x}
            x={x}
            y="65"
            width="19"
            height="22"
            fill="#ffcf68"
            stroke="#431e21"
            strokeWidth="4"
          />
        ))}
      </g>
      <path fill="white" d="M0 560Q490 480 1030 588T1400 520V720H0Z" />
      <path fill="#bfdff5" d="M0 680Q720 740 1400 521V720H0Z" />
      <path fill="url(#mist)" d="M0 0H1400V720H0Z" />
      {[
        [-15, 469, 4],
        [77, 571, 2],
        [810, 477, 2],
        [864, 442, 2.6],
        [919, 520, 1.4],
        [1280, 349, 4],
        [1360, 230, 6],
        [1216, 543, 2.5],
      ].map(([x, y, s]) => (
        <use
          key={x}
          href="#pine"
          fill="#123e56"
          transform={`translate(${x} ${y}) scale(${s})`}
        />
      ))}
      {Array.from({ length: 100 }, (_, i) => (
        <circle
          key={i}
          cx={(i * 271) % 1400}
          cy={(i * i * 17) % 700}
          r={(i % 3) + 1}
          fill="white"
          opacity=".8"
        />
      ))}
    </svg>
  );
}
