import { useRef, useState } from 'react';

const MONEY_ITEMS = [
  { id: 1, left: '4%', delay: '0s', dur: '10.5s', drift: '28px', rot: '260deg', scale: 0.9, opacity: 0.34, kind: 'bill' },
  { id: 2, left: '11%', delay: '2.1s', dur: '8.8s', drift: '-22px', rot: '340deg', scale: 0.78, opacity: 0.3, kind: 'coin' },
  { id: 3, left: '18%', delay: '4.4s', dur: '11.4s', drift: '36px', rot: '-290deg', scale: 1.0, opacity: 0.32, kind: 'bill' },
  { id: 4, left: '26%', delay: '1.2s', dur: '9.6s', drift: '-18px', rot: '310deg', scale: 0.85, opacity: 0.28, kind: 'bill' },
  { id: 5, left: '34%', delay: '6.0s', dur: '8.2s', drift: '24px', rot: '360deg', scale: 0.82, opacity: 0.36, kind: 'coin' },
  { id: 6, left: '43%', delay: '3.1s', dur: '12.0s', drift: '-30px', rot: '-250deg', scale: 0.92, opacity: 0.26, kind: 'bill' },
  { id: 7, left: '52%', delay: '0.6s', dur: '9.1s', drift: '20px', rot: '320deg', scale: 0.8, opacity: 0.34, kind: 'coin' },
  { id: 8, left: '61%', delay: '5.2s', dur: '10.8s', drift: '-26px', rot: '280deg', scale: 0.96, opacity: 0.3, kind: 'bill' },
  { id: 9, left: '70%', delay: '2.7s', dur: '8.6s', drift: '32px', rot: '-330deg', scale: 0.84, opacity: 0.35, kind: 'coin' },
  { id: 10, left: '78%', delay: '7.1s', dur: '11.2s', drift: '-20px', rot: '295deg', scale: 1.02, opacity: 0.32, kind: 'bill' },
  { id: 11, left: '86%', delay: '1.8s', dur: '9.4s', drift: '18px', rot: '-310deg', scale: 0.86, opacity: 0.3, kind: 'bill' },
  { id: 12, left: '93%', delay: '4.9s', dur: '8.9s', drift: '-24px', rot: '350deg', scale: 0.78, opacity: 0.36, kind: 'coin' },
  { id: 13, left: '22%', delay: '8.3s', dur: '10.2s', drift: '26px', rot: '270deg', scale: 0.88, opacity: 0.28, kind: 'coin' },
  { id: 14, left: '66%', delay: '9.0s', dur: '11.6s', drift: '-28px', rot: '-260deg', scale: 0.92, opacity: 0.28, kind: 'bill' },
];

export function FallingMoneyBackground() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 overflow-hidden z-0"
    >
      {MONEY_ITEMS.map((item) => (
        <div
          key={item.id}
          className="money-drop absolute -top-12"
          style={{
            left: item.left,
            '--money-delay': item.delay,
            '--money-dur': item.dur,
            '--money-drift': item.drift,
            '--money-rot': item.rot,
            '--money-opacity': item.opacity,
          }}
        >
          {item.kind === 'bill' ? (
            <svg
              width={Math.round(38 * item.scale)}
              height={Math.round(22 * item.scale)}
              viewBox="0 0 38 22"
              fill="none"
            >
              <rect
                x="1"
                y="1"
                width="36"
                height="20"
                rx="3.5"
                fill="#0D281E"
                stroke="#10B981"
                strokeWidth="1.4"
              />
              <rect
                x="4"
                y="4"
                width="30"
                height="14"
                rx="2"
                stroke="#34D399"
                strokeOpacity="0.45"
                strokeWidth="0.9"
              />
              <circle cx="19" cy="11" r="4.6" fill="#10B981" fillOpacity="0.22" stroke="#34D399" strokeWidth="1" />
              <text
                x="19"
                y="13.8"
                textAnchor="middle"
                fill="#A7F3D0"
                fontSize="7.5"
                fontWeight="700"
              >
                ₫
              </text>
            </svg>
          ) : (
            <svg
              width={Math.round(22 * item.scale)}
              height={Math.round(22 * item.scale)}
              viewBox="0 0 22 22"
              fill="none"
            >
              <circle cx="11" cy="11" r="9.5" fill="#2A210B" stroke="#D4AF37" strokeWidth="1.5" />
              <circle cx="11" cy="11" r="6.8" stroke="#F3D57A" strokeOpacity="0.5" strokeWidth="0.9" />
              <text
                x="11"
                y="14"
                textAnchor="middle"
                fill="#F3D57A"
                fontSize="8.5"
                fontWeight="700"
              >
                ₫
              </text>
            </svg>
          )}
        </div>
      ))}
    </div>
  );
}

export function PerimeterRunningCat() {
  const [jumpSeq, setJumpSeq] = useState(0);
  const [jumping, setJumping] = useState(false);
  const timerRef = useRef(null);

  function handleCatClick(e) {
    e.stopPropagation();
    if (timerRef.current) clearTimeout(timerRef.current);
    setJumping(false);
    requestAnimationFrame(() => {
      setJumpSeq((n) => n + 1);
      setJumping(true);
      timerRef.current = setTimeout(() => {
        setJumping(false);
      }, 620);
    });
  }

  return (
    <>
      {/* Vệt sáng vàng chạy trên viền khung đồng bộ 100% với vị trí con mèo */}
      <div aria-hidden="true" className="cat-border-light-layer">
        <div className="cat-border-glow" />
      </div>

      {/* Mèo mướp vàng chạy sát mép khung — click vào sẽ nhảy lên */}
      <div className="cat-runner-track">
        <div className="cat-runner">
          <div
            role="button"
            tabIndex={-1}
            aria-label="Mèo may mắn — bấm để mèo nhảy lên"
            onClick={handleCatClick}
            className="cat-sprite"
          >
            {jumping && (
              <span
                key={`meow-${jumpSeq}`}
                className="cat-meow-pop whitespace-nowrap px-1.5 py-0.5 rounded-md bg-[#121620]/95 border border-[#D4AF37]/60 text-[10px] font-bold text-[#F3D57A] shadow-md"
              >
                Meo! +₫
              </span>
            )}
            <div key={`jump-${jumpSeq}`} className={jumping ? 'cat-jump-active' : ''}>
              <svg width="56" height="34" viewBox="0 0 56 34" fill="none">
              <defs>
                <linearGradient id="catCoat" x1="12" y1="8" x2="48" y2="26" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#F5C97B" />
                  <stop offset="55%" stopColor="#DD9A3B" />
                  <stop offset="100%" stopColor="#B87320" />
                </linearGradient>
                <linearGradient id="catHeadCoat" x1="38" y1="4" x2="52" y2="18" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#F9D997" />
                  <stop offset="100%" stopColor="#D69234" />
                </linearGradient>
              </defs>

              <g className="cat-body-bob">
                {/* Đuôi mèo cong chữ S mềm mại có vằn */}
                <g className="cat-tail">
                  <path
                    d="M14 17.5 C8.5 16, 4.5 11.5, 6 7 C7 4.2, 10.2 4.6, 10.5 6.8"
                    stroke="#D69234"
                    strokeWidth="3.2"
                    strokeLinecap="round"
                  />
                  <path
                    d="M7.5 13 C6.6 11.8, 6.2 10.5, 6.1 9.2"
                    stroke="#925210"
                    strokeWidth="1.4"
                    strokeLinecap="round"
                  />
                </g>

                {/* Chân sau (bên xa) */}
                <g className="cat-leg-fb">
                  <path
                    d="M20 22 Q18 26 21 30.5"
                    stroke="#A66418"
                    strokeWidth="2.8"
                    strokeLinecap="round"
                  />
                  <ellipse cx="22" cy="31" rx="2.1" ry="1.2" fill="#FEF3C7" />
                </g>

                {/* Chân trước (bên xa) */}
                <g className="cat-leg-ff">
                  <path
                    d="M39 22 Q41 26.5 43.5 30.5"
                    stroke="#A66418"
                    strokeWidth="2.7"
                    strokeLinecap="round"
                  />
                  <ellipse cx="44.5" cy="31" rx="2" ry="1.15" fill="#FEF3C7" />
                </g>

                {/* Thân mèo uyển chuyển (lưng cong + ngực kem) */}
                <path
                  d="M13.5 18.5 C15 12.2, 23 11.5, 31 12.8 C36.5 13.7, 40.5 14.8, 42 18.2 C43 21, 39.5 23.6, 34 23.6 L21 23.6 C16.2 23.6, 12.8 21.8, 13.5 18.5 Z"
                  fill="url(#catCoat)"
                />
                {/* Bụng & ngực trắng kem */}
                <path
                  d="M21 22.8 C27 23.6, 35 23.4, 40.5 20.4 C39.5 22.6, 35.5 23.7, 30 23.8 C25 23.9, 22 23.5, 21 22.8 Z"
                  fill="#FEF3C7"
                  fillOpacity="0.9"
                />

                {/* Vằn mướp nhẹ trên lưng */}
                <path
                  d="M21 13.2 Q22 15.8 20.8 18 M25.5 12.7 Q26.6 15.6 25.4 18 M30 13.1 Q31 15.7 29.9 17.8"
                  stroke="#925210"
                  strokeOpacity="0.55"
                  strokeWidth="1.35"
                  strokeLinecap="round"
                />

                {/* Chân sau (bên gần — có đùi cong tự nhiên) */}
                <g className="cat-leg-nb">
                  <path
                    d="M17.5 19.5 C14.8 22.2, 15.5 25.8, 14 30.2"
                    stroke="#DD9A3B"
                    strokeWidth="3.2"
                    strokeLinecap="round"
                  />
                  <ellipse cx="15" cy="31" rx="2.3" ry="1.25" fill="#FEF3C7" />
                </g>

                {/* Chân trước (bên gần) */}
                <g className="cat-leg-nf">
                  <path
                    d="M36 20.5 C36.5 24.5, 37.8 27.5, 39.5 30.4"
                    stroke="#E7AA4D"
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                  <ellipse cx="40.6" cy="31" rx="2.2" ry="1.2" fill="#FEF3C7" />
                </g>

                {/* Vòng cổ đỏ + chuông vàng */}
                <path
                  d="M39.2 14.5 Q41.5 17.8 39.5 21.2"
                  stroke="#DC2626"
                  strokeWidth="2.1"
                  strokeLinecap="round"
                />
                <circle cx="41.8" cy="20.6" r="1.6" fill="#FDE68A" stroke="#B45309" strokeWidth="0.6" />

                {/* Tai sau */}
                <path d="M40.5 8.8 L41.5 3.2 L45.2 7.2 Z" fill="#C98225" />

                {/* Đầu mèo */}
                <path
                  d="M39.5 12.6 C39.5 8.8, 43.2 6.8, 46.8 7.6 C50.5 8.4, 52.8 11.4, 52.2 14.6 C51.6 17.4, 48.2 18.6, 44.6 18.2 C41.2 17.8, 39.5 15.6, 39.5 12.6 Z"
                  fill="url(#catHeadCoat)"
                />
                {/* Mõm & má kem */}
                <ellipse cx="49.5" cy="15.2" rx="2.7" ry="1.8" fill="#FEF3C7" fillOpacity="0.92" />

                {/* Tai trước + lòng tai hồng */}
                <path d="M43.8 8 L46.2 2.8 L48.4 8.2 Z" fill="#F5C97B" />
                <path d="M45 7.4 L46.3 4.4 L47.4 7.5 Z" fill="#FDA4AF" />

                {/* Mắt xanh ngọc sắc nét */}
                <ellipse cx="48.2" cy="12" rx="1.55" ry="1.35" fill="#10B981" />
                <ellipse cx="48.4" cy="12" rx="0.65" ry="1.1" fill="#0B0E14" />
                <circle cx="48.8" cy="11.5" r="0.38" fill="#FFFFFF" />

                {/* Mũi hồng nhỏ & ria mép mảnh */}
                <polygon points="51.6,13.6 52.7,14.2 51.8,14.8" fill="#F43F5E" />
                <path
                  d="M50.5 14.8 L54.6 14.2 M50.5 15.4 L54.8 15.8 M50.2 16 L54 17.2"
                  stroke="#FDE68A"
                  strokeOpacity="0.7"
                  strokeWidth="0.6"
                  strokeLinecap="round"
                />
              </g>
              </svg>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
