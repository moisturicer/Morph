import { useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'

interface Props {
  placeholder?: string
  value: string
  onChange: (value: string) => void
  required?: boolean
  autoFocus?: boolean
  invalid?: boolean
}

export default function PasswordInput({ placeholder = 'password', value, onChange, required, autoFocus, invalid }: Props) {
  const [show, setShow] = useState(false)

  return (
    <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
      <input
        type={show ? 'text' : 'password'}
        placeholder={placeholder}
        value={value}
        onChange={e => onChange(e.target.value)}
        required={required}
        autoFocus={autoFocus}
        style={{ paddingRight: 42, width: '100%', ...(invalid ? { borderColor: '#dc2626' } : {}) }}
      />
      <button
        type="button"
        onClick={() => setShow(s => !s)}
        style={{
          position: 'absolute', right: 12,
          background: 'none', border: 'none', padding: 0,
          color: 'var(--text-muted)', cursor: 'pointer', display: 'flex',
        }}
        tabIndex={-1}
      >
        {show ? <EyeOff size={16} /> : <Eye size={16} />}
      </button>
    </div>
  )
}
