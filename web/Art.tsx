import type { Show } from './core'

export function Mark() {
  return (
    <span className="brand">
      <svg viewBox="0 0 40 40" aria-hidden="true">
        <rect x="2" y="2" width="36" height="36" rx="12" fill="#5635db" />
        <g fill="none" stroke="white" strokeWidth="3.8" strokeLinecap="round" transform="rotate(-28 20 20)">
          <path d="M28 12H17a4 4 0 000 8h6a4 4 0 010 8H12" />
          <path d="M12 16H9m22 8h-3" />
        </g>
      </svg>
      seatloom<span>.</span>
    </span>
  )
}

export function Burst({ x, y, r, color }: { x: number; y: number; r: number; color: string }) {
  return (
    <g transform={`translate(${x} ${y})`} fill={color}>
      {Array.from({ length: 9 }, (_, i) => (
        <rect key={i} x={-r} y={-r * 0.105} width={2 * r} height={r * 0.21} transform={`rotate(${20 * i})`} />
      ))}
    </g>
  )
}

export function Poster() {
  return (
    <svg className="poster" viewBox="0 0 520 368" aria-hidden="true">
      <g stroke="#3a2293" opacity=".8" fill="none" strokeWidth="1.5">
        {Array.from({ length: 7 }, (_, i) => (
          <ellipse
            key={i}
            cx="261"
            cy="194"
            rx={173 + i * 12}
            ry={56 + i * 10}
            transform="rotate(-21 261 194)"
          />
        ))}
      </g>
      <g transform="rotate(15 332 165)">
        <rect x="238" y="41" width="180" height="264" rx="14" fill="#261d36" />
        <circle cx="328" cy="138" r="76" fill="#ff6239" />
        {Array.from({ length: 6 }, (_, i) => (
          <circle key={i} cx="328" cy="138" r={37 + 6 * i} stroke="#2a1930" strokeWidth="1.5" fill="none" />
        ))}
        <circle cx="328" cy="138" r="20" fill="#ffecc2" />
        <path d="M253 232H403M253 248H365" stroke="#ffecc2" strokeWidth="7" />
      </g>
      <g transform="rotate(-16 213 185)">
        <path
          fill="#fffcf2"
          stroke="#261d36"
          strokeWidth="3"
          d="M119 49h158q14 0 14 14v157a15 15 0 0 0 0 30v54q0 14-14 14H119q-14 0-14-14v-54a15 15 0 0 0 0-30V63q0-14 14-14Z"
        />
        <text x="124" y="82" fontSize="18" fontWeight="900" letterSpacing="1.6" fill="#261d36">
          ADMIT ONE
        </text>
        <path d="M123 95H273M123 206H273" stroke="#261d36" strokeWidth="2" />
        <Burst x={198} y={151} r={48} color="#6043e5" />
        <circle cx="198" cy="151" r="14" fill="#ff6739" />
        <path d="M130 235H266" stroke="#261d36" strokeDasharray="6 5" strokeWidth="2" />
        {Array.from({ length: 40 }, (_, i) => (
          <rect key={i} x={126 + i * 3.66} y="257" width={i % 3 ? 1.45 : 3} height="38" fill="#211c33" />
        ))}
      </g>
      <Burst x={418} y={240} r={56} color="#ff5d2c" />
      <path
        d="M77 59q0 33 32 33-32 0-32 34 0-34-32-34 32 0 32-33M459 100q0 20 21 20-21 0-21 22 0-22-21-22 21 0 21-20"
        fill="#fff8df"
      />
    </svg>
  )
}

export function Cover({ show }: { show: Show }) {
  if (show.cover) return <img className="cover-img" src={show.cover} alt="" />
  const category = show.category.toLowerCase()
  const type = ['music', 'workshop', 'comedy', 'sports', 'theatre', 'food', 'cinema'].indexOf(category)
  const bg = ['#ff6638', '#c5c3ff', '#ffca47', '#91dec2', '#f2a7c9', '#fca891', '#94c6ff'][type] || '#c5c3ff'
  const ink = '#201a36'
  return (
    <svg className="cover-img" viewBox="0 0 400 214" aria-hidden="true" style={{ background: bg }}>
      {type === 0 ? (
        <g>
          <circle cx="237" cy="121" r="142" fill={ink} />
          {Array.from({ length: 13 }, (_, i) => (
            <circle key={i} cx="237" cy="121" r={50 + i * 7} fill="none" stroke="#9683c7" opacity=".58" />
          ))}
          <circle cx="237" cy="121" r="45" fill="#f9adc7" />
          <circle cx="237" cy="121" r="8" fill={ink} />
          <Burst x={100} y={140} r={52} color="#ffdb68" />
        </g>
      ) : type === 1 ? (
        <g>
          <path d="M50 214V150a110 110 0 01220 0v64" fill="#6544dd" />
          <path d="M240 214V99a65 65 0 01130 0v115" fill="#fea17b" />
          <path
            d="M164 30h64c-15 30-19 48 12 68q72 42 5 116H142q-60-79 10-116c29-20 28-38 12-68"
            fill="#ffecc6"
          />
          <ellipse cx="196" cy="30" rx="32" ry="8" fill={ink} />
          {[138, 153, 168, 183].map((y) => (
            <path d={`M130 ${y}q64 15 136 0`} key={y} stroke="#e97544" strokeWidth="5" fill="none" />
          ))}
          <Burst x={304} y={58} r={27} color="#fff8ec" />
        </g>
      ) : type === 2 ? (
        <g transform="rotate(-12 218 110)">
          <circle cx="218" cy="112" r="104" fill="#ff714d" stroke={ink} strokeWidth="5" />
          <path d="M174 75V96M254 75V96" strokeWidth="19" strokeLinecap="round" stroke={ink} />
          <path d="M151 126Q215 144 283 119C273 211 167 211 151 126Z" fill={ink} />
          <path d="M161 132Q218 147 273 126L267 140Q219 157 169 146Z" fill="white" />
          <Burst x={332} y={80} r={35} color="#6544dd" />
        </g>
      ) : type === 3 ? (
        <g stroke={ink} strokeWidth="6" fill="none">
          <path d="M70 0V214M98 0V214M0 165H400" stroke="#fff9dc" />
          <g transform="rotate(-28 242 103)">
            <circle cx="242" cy="103" r="117" fill="#ff6638" />
            <path d="M242-14V220M125 103H359M161 17Q259 103 161 189M323 17Q225 103 323 189" />
          </g>
        </g>
      ) : type === 4 ? (
        <g>
          {Array.from({ length: 7 }, (_, i) => (
            <path
              key={i}
              d={`M${64 + i * 18} 220V154a${146 - i * 18} ${146 - i * 18} 0 0 1 ${292 - i * 36} 0v66`}
              fill={i % 2 ? '#ef9fc5' : '#552bc9'}
            />
          ))}
          <Burst x={210} y={103} r={30} color="#ffe471" />
        </g>
      ) : type === 5 ? (
        <g>
          <circle cx="226" cy="113" r="134" fill="#fff9eb" />
          <circle cx="226" cy="113" r="109" fill="none" stroke="#fe6934" strokeWidth="5" />
          <circle cx="225" cy="110" r="68" fill="#ee4826" />
          <path d="M223 69Q157 54 168 20Q208 21 223 69Q228 19 276 23Q267 69 223 69" fill="#215e45" />
        </g>
      ) : (
        <g>
          <Burst x={231} y={111} r={139} color="#5832d4" />
          <circle cx="231" cy="111" r="55" fill={ink} />
          <path d="M215 82L263 111L215 140Z" fill="white" />
        </g>
      )}
    </svg>
  )
}
