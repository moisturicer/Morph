// pick whether to add a task or a goal

import { useNavigate } from 'react-router-dom'
import { CheckSquare, Target } from 'lucide-react'

export default function Add() {
  const navigate = useNavigate()
  return (
    <div style={{
      display: 'flex', flexDirection: 'column', justifyContent: 'center',
      minHeight: '78svh', gap: 14, padding: '32px 24px',
    }}>
      <h1 style={{ textAlign: 'center', marginBottom: 12 }}>What are you adding?</h1>

      <button
        className="btn-primary"
        onClick={() => navigate('/tasks/new')}
        style={{ display: 'flex', alignItems: 'center', gap: 14, justifyContent: 'center', padding: '20px 24px', fontSize: 16 }}
      >
        <CheckSquare size={20} />
        Task
      </button>

      <button
        className="btn-primary"
        onClick={() => navigate('/goals/new')}
        style={{ display: 'flex', alignItems: 'center', gap: 14, justifyContent: 'center', padding: '20px 24px', fontSize: 16 }}
      >
        <Target size={20} />
        Goal
      </button>

      <button onClick={() => navigate(-1)} style={{ marginTop: 8 }}>Cancel</button>
    </div>
  )
}
