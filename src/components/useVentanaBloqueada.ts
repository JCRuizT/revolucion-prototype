import { useState } from 'react'

// Ventana bloqueada: un clic en el fondo no la cierra, solo la hace rebotar para avisar que sigue abierta (DIS-02).
// Se cierra con el botón de cerrar, con las acciones de la ventana o con Escape.
export function useVentanaBloqueada() {
  const [rebotando, setRebotando] = useState(false)

  return {
    propsFondo: {
      onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => {
        if (e.target === e.currentTarget) setRebotando(true)
      },
    },
    propsVentana: {
      onAnimationEnd: () => setRebotando(false),
    },
    claseRebote: rebotando ? 'ventana-rebote' : '',
  }
}
