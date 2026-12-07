export function StorageStatus({ persisted }: { persisted: boolean | undefined }) {
  return (
    <section className="card">
      <h2>พื้นที่จัดเก็บข้อมูล</h2>
      <p data-testid="storage-status">
        {persisted === undefined
          ? 'กำลังตรวจสอบ…'
          : persisted
            ? 'พื้นที่จัดเก็บ: ถาวร (ระบบจะไม่ลบข้อมูลเองเมื่อพื้นที่เต็ม)'
            : 'พื้นที่จัดเก็บ: ไม่ถาวร (ควรสำรองข้อมูลเป็นประจำ)'}
      </p>
    </section>
  )
}
