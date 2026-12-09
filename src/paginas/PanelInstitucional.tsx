// Panel izquierdo del inicio de sesión aprobado por el cliente.
export function PanelInstitucional() {
  return (
    <section className="relative hidden overflow-hidden bg-institucional lg:flex lg:flex-col lg:justify-end lg:p-14">
      <svg
        aria-hidden="true"
        className="absolute inset-0 size-full"
        viewBox="0 0 900 1250"
        preserveAspectRatio="xMidYMid slice"
        fill="none"
        stroke="#0b3a5c"
        strokeWidth="1.5"
      >
        <rect x="290" y="270" width="320" height="320" transform="rotate(45 450 430)" />
        <rect x="70" y="620" width="300" height="300" transform="rotate(45 220 770)" />
        <rect x="330" y="760" width="330" height="330" transform="rotate(45 495 925)" />
        <rect x="560" y="820" width="380" height="380" transform="rotate(45 750 1010)" />
        <rect x="-160" y="930" width="420" height="420" transform="rotate(45 50 1140)" />
      </svg>
      <div className="relative max-w-lg">
        <p className="flex gap-4 text-sm font-semibold tracking-[0.12em] text-institucional-suave uppercase">
          <span>Sede principal</span>
          <span>Calle 63A # 05</span>
        </p>
        <p className="mt-4 text-[32px] leading-tight font-semibold text-white">Visión empresarial, capacidad operativa.</p>
        <p className="mt-4 text-lg text-institucional-suave">Soluciones integrales para la gestión y mantenimiento de flotas institucionales.</p>
      </div>
    </section>
  )
}
