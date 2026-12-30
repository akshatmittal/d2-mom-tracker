const range = (n: number) => Array.from({ length: n }, (_, i) => i);
function Tent({ x, y, s }: { x: number; y: number; s: number }) {
  return (
    <g transform={`translate(${x},${y}) scale(${s})`}>
      <path d="M0 0v-34" stroke="#f8b66d" strokeWidth="2" />
      <path fill="#eb5974" d="M1 -34q24 -7 43 7q-21 -4 -43 7" />
      <path
        fill="#291b48"
        d="M-120 110Q-26 81 0 0Q30 79 120 110L134 225H-134Z"
      />
      {range(6).map((i) => (
        <path
          key={i}
          fill={
            ["#9c3b66", "#dc556b", "#ff987c", "#fe7568", "#b03c66", "#762862"][
              i
            ]
          }
          d={`M0 0 Q${i * 10 - 29} 81 ${i * 42 - 126} 110 h22 Q${i * 10 - 23} 80 0 0`}
        />
      ))}
      {range(10).map((i) => (
        <g key={i} transform={`translate(${i * 25 - 125} 110)`}>
          <path
            d="M0 0q12 28 25 0"
            fill="#7e2857"
            stroke="#ffc978"
            strokeWidth="2"
          />
          <circle r="3" fill="#ffe59b" />
        </g>
      ))}
      <path fill="#f38c65" d="M-32 202Q-4 170 0 129Q7 168 32 202Z" />
      <path d="M-125 110H125" stroke="#ffdd95" strokeWidth="3" />
    </g>
  );
}
export function Scene() {
  return (
    <svg
      className="scene"
      viewBox="0 0 800 260"
      preserveAspectRatio="xMaxYMid slice"
      aria-hidden
    >
      <defs>
        <radialGradient id="sky">
          <stop stopColor="#ed7884" />
          <stop offset=".46" stopColor="#914773" />
          <stop offset="1" stopColor="#231d40" />
        </radialGradient>
        <linearGradient id="moon" x2="0" y2="1">
          <stop stopColor="#fff4c9" />
          <stop offset="1" stopColor="#ff9e79" />
        </linearGradient>
      </defs>
      <ellipse cx="509" cy="194" rx="440" ry="300" fill="url(#sky)" />
      <circle cx="494" cy="116" r="84" fill="#ffba82" opacity=".16" />
      <circle cx="494" cy="116" r="74" fill="url(#moon)" />
      {range(96).map((i) => (
        <circle
          key={i}
          cx={(i * 137) % 800}
          cy={(i * i * 13) % 234}
          fill="#ffd38b"
          r={(i % 5) * 0.35}
        />
      ))}
      {range(12).map((i) => (
        <path
          key={i}
          transform={`translate(${(i * 149) % 800},${70 + ((i * 37) % 145)})`}
          fill="#552e62"
          opacity=".4"
          d="M-120 0q44 -3 65 -9q25 -25 55 -3q24 -8 41 4L125 0Z"
        />
      ))}
      <g transform="translate(347,157)" stroke="#382049" strokeWidth="3">
        <circle r="71" fill="none" />
        <circle r="58" fill="none" />
        {range(16).map((i) => (
          <g key={i} transform={`rotate(${22.5 * i})`}>
            <path d="M0 0V71" />
            <circle cy="71" r="6" fill="#efa374" />
            <circle cy="58" r="2" stroke="none" fill="#ffdf92" />
          </g>
        ))}
        <path d="M-38 114L0 0L38 114" fill="none" strokeWidth="9" />
      </g>
      <Tent x={425} y={129} s={0.72} />
      <Tent x={677} y={104} s={0.9} />
      <Tent x={555} y={49} s={1.15} />
      <Tent x={760} y={80} s={1.3} />
      <Tent x={266} y={138} s={0.9} />
      {[0, 1].map((i) => (
        <g
          key={i}
          transform={
            i ? "translate(565 110) scale(.7 .65)" : "translate(150 87)"
          }
        >
          <path
            fill="none"
            stroke="#2c2041"
            strokeWidth="3"
            d="M0 0 Q200 170 400 0"
          />
          {range(21).map((j) => (
            <circle
              key={j}
              cx={j * 20}
              cy={340 * (j / 20) * (1 - j / 20) + 5}
              r={j % 2 ? 3 : 4}
              fill="#ffde91"
              style={{ filter: "drop-shadow(0 0 5px #ff9763)" }}
            />
          ))}
        </g>
      ))}
      <path
        fill="#17152b"
        d="M0 218L180 193L325 230L370 211L445 237L510 224L566 253L642 217L696 222L776 183L800 186V260H0Z"
      />
    </svg>
  );
}
