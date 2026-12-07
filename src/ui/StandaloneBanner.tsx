import { useEffect, useState } from 'react'
import { isStandalone } from './standalone'

/** Non-blocking notice shown only when the app runs in a browser tab. */
export function StandaloneBanner() {
  const [standalone, setStandalone] = useState(isStandalone)

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return
    const mq = window.matchMedia('(display-mode: standalone)')
    const onChange = () => setStandalone(isStandalone())
    mq.addEventListener?.('change', onChange)
    return () => mq.removeEventListener?.('change', onChange)
  }, [])

  if (standalone) return null
  return (
    <div className="banner" role="note">
      กำลังเปิดในเบราว์เซอร์ — ควรใช้แอปจากไอคอนบนหน้าจอโฮม: ใน Safari แตะปุ่มแชร์ แล้วเลือก
      “เพิ่มไปยังหน้าจอโฮม” ข้อมูลที่บันทึกในแท็บ Safari จะไม่ถูกเก็บในแอปที่ติดตั้ง
    </div>
  )
}
