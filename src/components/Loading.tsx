export function PageLoading() {
  return (
    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '64px 0' }}>
      <div className="spinner" />
    </div>
  )
}

export function PageError({ message = 'something went wrong' }: { message?: string }) {
  return (
    <div style={{ textAlign: 'center', padding: '64px 0', color: 'var(--text-muted)' }}>
      <p style={{ fontSize: 32, marginBottom: 8 }}>✦</p>
      <p>{message}</p>
    </div>
  )
}
