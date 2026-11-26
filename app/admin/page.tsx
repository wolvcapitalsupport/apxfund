'use client'
import { useEffect, useState, useCallback } from 'react'
import { useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import { formatCurrency, formatDate, getStatusColor } from '@/lib/utils'
import {
  Users, DollarSign, ArrowUpCircle, ArrowDownCircle,
  Search, UserCheck, UserX, PlusCircle, Loader2,
  FileCheck, CheckCircle, XCircle, Eye, Clock,
  TrendingUp, Shield, BarChart3, AlertTriangle, X,
  MinusCircle, Wallet, ListOrdered, ChevronRight,
  Receipt, ToggleLeft, ToggleRight, Mail, Edit2, Save, Trash2,
  Send, Inbox, UserPlus, Globe, Coins, ArrowLeftRight
} from 'lucide-react'
import toast from 'react-hot-toast'
import AdminApxWithdrawals from '@/components/AdminApxWithdrawals'
import AdminAuditLog from '@/components/AdminAuditLog'
import { APX_TOKEN_TEMPLATES } from '@/lib/apxEmailTemplates'
type Tab = 'overview' | 'deposits' | 'withdrawals' | 'kyc' | 'users' | 'roi' | 'wallets' | 'email' | 'investments' | 'apx' | 'apxWithdrawals' | 'audit'

// ─────────────────────────────────────────────────────────────────────
// Shared helpers
// ─────────────────────────────────────────────────────────────────────

function StatusBadge({ status }: { status: string }) {
  return (
    <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${getStatusColor(status)}`}>
      {status}
    </span>
  )
}

function Spinner() {
  return <div className="w-8 h-8 rounded-full border-2 border-[#c9a84c] border-t-transparent animate-spin" />
}

function ReviewModal({ title, subtitle, onClose, onApprove, onReject, loading, children }: {
  title: string; subtitle?: string
  onClose: () => void; onApprove: (n: string) => void; onReject: (n: string) => void
  loading: boolean; children?: React.ReactNode
}) {
  const [note, setNote] = useState('')
  return (
    <div className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-[#12121f] border border-[#1e1e35] rounded-2xl w-full max-w-lg shadow-2xl">
        <div className="flex items-start justify-between p-6 border-b border-[#1e1e35]">
          <div><h3 className="font-bold text-lg">{title}</h3>{subtitle && <p className="text-gray-500 text-sm mt-0.5">{subtitle}</p>}</div>
          <button onClick={onClose} className="text-gray-500 hover:text-white ml-4"><X size={20} /></button>
        </div>
        <div className="p-6 space-y-4">
          {children}
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">Admin Note <span className="text-gray-500">(shown to user on rejection)</span></label>
            <textarea value={note} onChange={e => setNote(e.target.value)} rows={3} placeholder="Optional note..."
              className="w-full bg-[#0a0a14] border border-[#1e1e35] rounded-xl px-4 py-3 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-[#c9a84c] resize-none" />
          </div>
        </div>
        <div className="flex gap-3 p-6 pt-0">
          <button onClick={() => onReject(note)} disabled={loading}
            className="flex-1 py-3 rounded-xl border border-red-500/30 text-red-400 hover:bg-red-400/10 text-sm font-semibold transition-all disabled:opacity-50 flex items-center justify-center gap-2">
            {loading ? <Loader2 size={14} className="animate-spin" /> : <XCircle size={16} />} Reject
          </button>
          <button onClick={() => onApprove(note)} disabled={loading}
            className="flex-1 btn-gold py-3 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-50">
            {loading ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle size={16} />} Approve
          </button>
        </div>
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────
// User Detail Drawer — credit / debit / assign investment
// ─────────────────────────────────────────────────────────────────────
function UserDrawer({ userId, onClose, onRefresh }: { userId: string; onClose: () => void; onRefresh: () => void }) {
  const [user, setUser] = useState<any>(null)
  const [plans, setPlans] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [activeAction, setActiveAction] = useState<'credit' | 'debit' | 'creditApx' | 'invest' | null>(null)
  const [actionLoading, setActionLoading] = useState(false)
  const [editingTransaction, setEditingTransaction] = useState<any>(null)
  const [transactionNote, setTransactionNote] = useState('')
  const [transactionAdminNote, setTransactionAdminNote] = useState('')
  const [transactionTxHash, setTransactionTxHash] = useState('')

  // Credit / Debit form
  const [adjAmount, setAdjAmount] = useState('')
  const [adjNote, setAdjNote] = useState('')

  // Invest form
  const [investPlanId, setInvestPlanId] = useState('')
  const [investAmount, setInvestAmount] = useState('')
  const [bypassBalance, setBypassBalance] = useState(false)

  useEffect(() => {
    let cancelled = false
    const controller = new AbortController()
    const timeout = window.setTimeout(() => controller.abort(), 15000)
    setLoading(true)
    setLoadError('')
    const readJson = async (response: Response) => {
      const raw = await response.text()
      let data: any = {}
      try { data = raw ? JSON.parse(raw) : {} } catch { throw new Error(`Server returned an invalid response (${response.status})`) }
      if (!response.ok) throw new Error(data.error || `Request failed (${response.status})`)
      return data
    }
    Promise.all([
      fetch(`/api/admin/users/detail?userId=${encodeURIComponent(userId)}`, { signal: controller.signal }).then(readJson),
      fetch('/api/plans', { signal: controller.signal }).then(readJson),
    ]).then(([u, p]) => {
      if (cancelled) return
      setUser(u)
      setPlans(Array.isArray(p) ? p : [])
      if (Array.isArray(p) && p.length > 0) setInvestPlanId(p[0].id)
    }).catch((error: any) => {
      if (cancelled || error.name === 'AbortError') return
      setLoadError(error.message || 'Unable to load this user')
    }).finally(() => {
      if (!cancelled) setLoading(false)
    })
    return () => { cancelled = true; controller.abort(); window.clearTimeout(timeout) }
  }, [userId])

  const doAction = async () => {
    if (!activeAction) return
    setActionLoading(true)

    let body: any = { userId, action: '' }

    if (activeAction === 'credit') {
      if (!adjAmount || parseFloat(adjAmount) <= 0) { toast.error('Enter a valid amount'); setActionLoading(false); return }
      body = { userId, action: 'creditBalance', amount: parseFloat(adjAmount), note: adjNote }
    } else if (activeAction === 'creditApx') {
      if (!adjAmount || parseFloat(adjAmount) <= 0) { toast.error('Enter a valid APX amount'); setActionLoading(false); return }
      body = { userId, action: 'creditApx', amount: parseFloat(adjAmount), note: adjNote }
    } else if (activeAction === 'debit') {
      if (!adjAmount || parseFloat(adjAmount) <= 0) { toast.error('Enter a valid amount'); setActionLoading(false); return }
      body = { userId, action: 'debitBalance', amount: parseFloat(adjAmount), note: adjNote }
    } else if (activeAction === 'invest') {
      if (!investPlanId || !investAmount || parseFloat(investAmount) <= 0) { toast.error('Select a plan and enter amount'); setActionLoading(false); return }
      body = { userId, action: 'assignInvestment', planId: investPlanId, amount: parseFloat(investAmount), bypassBalance }
    }

    try {
      const res = await fetch('/api/admin/users', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const data = await res.json()
      if (!res.ok) {
        toast.error(data.error)
      } else {
        toast.success(data.message)
        setActiveAction(null)
        setAdjAmount(''); setAdjNote(''); setInvestAmount('')
        // Refresh user data
        const updated = await fetch(`/api/admin/users/detail?userId=${userId}`).then(r => r.json())
        setUser(updated)
        onRefresh()
      }
    } catch {
      toast.error('Action failed')
    } finally {
      setActionLoading(false)
    }
  }

  const editTransaction = async () => {
    if (!editingTransaction) return
    setActionLoading(true)
    try {
      const res = await fetch('/api/admin/transactions', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ transactionId: editingTransaction.id, action: 'edit', note: transactionNote, adminNote: transactionAdminNote, txHash: transactionTxHash }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Unable to edit transaction')
      toast.success(data.message)
      setEditingTransaction(null)
      const updated = await fetch(`/api/admin/users/detail?userId=${encodeURIComponent(userId)}`).then(r => r.json())
      setUser(updated)
      onRefresh()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to edit transaction')
    } finally {
      setActionLoading(false)
    }
  }

  const deleteTransaction = async (transaction: any) => {
    if (!window.confirm('Remove this transaction from the user history? The balance will not be changed and the action will be audited.')) return
    setActionLoading(true)
    try {
      const res = await fetch('/api/admin/transactions', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ transactionId: transaction.id, action: 'delete' }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Unable to remove transaction')
      toast.success(data.message)
      const updated = await fetch(`/api/admin/users/detail?userId=${encodeURIComponent(userId)}`).then(r => r.json())
      setUser(updated)
      onRefresh()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to remove transaction')
    } finally {
      setActionLoading(false)
    }
  }

  const toggleActive = async () => {
    const res = await fetch('/api/admin/users', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, action: 'toggleActive' }),
    })
    if (res.ok) {
      const updated = await fetch(`/api/admin/users/detail?userId=${userId}`).then(r => r.json())
      setUser(updated)
      onRefresh()
      toast.success('User status updated')
    }
  }

  const toggleWithdrawalAccess = async () => {
    const enabling = !user?.withdrawalAccessOverride
    if (!window.confirm(`${enabling ? 'Enable' : 'Disable'} withdrawal access for ${user?.email}? This does not change investments or balances.`)) return
    const res = await fetch('/api/admin/users', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, action: 'toggleWithdrawalAccess' }),
    })
    const data = await res.json()
    if (!res.ok) return toast.error(data.error || 'Unable to update withdrawal access')
    const updated = await fetch(`/api/admin/users/detail?userId=${userId}`).then(r => r.json())
    setUser(updated)
    onRefresh()
    toast.success(data.message)
  }

  const selectedPlan = plans.find(p => p.id === investPlanId)

  return (
    <div className="fixed inset-0 z-50 flex">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="relative ml-auto w-full max-w-2xl bg-[#12121f] border-l border-[#1e1e35] flex flex-col h-full overflow-hidden shadow-2xl">
        {/* Drawer header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-[#1e1e35] flex-shrink-0">
          <h2 className="font-bold text-lg">User Management</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-white"><X size={20} /></button>
        </div>

        {loading ? (
          <div className="flex-1 flex items-center justify-center"><Spinner /></div>
        ) : loadError ? (
          <div className="flex-1 flex flex-col items-center justify-center gap-3 px-6 text-center">
            <AlertTriangle className="text-red-400" size={24} />
            <p className="text-sm text-red-300">{loadError}</p>
            <button onClick={onClose} className="text-xs text-[#c9a84c] hover:underline">Close and try again</button>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto">
            {/* User info header */}
            <div className="px-6 py-5 border-b border-[#1e1e35] bg-[#0a0a14]">
              <div className="flex items-center gap-4">
                <div className="w-14 h-14 rounded-2xl gold-gradient flex items-center justify-center text-[#0a0a14] text-xl font-black flex-shrink-0">
                  {user?.fullName?.[0]?.toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-bold text-lg">{user?.fullName}</div>
                  <div className="text-gray-500 text-sm">{user?.email}</div>
                  <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                    <span className={`text-xs px-2 py-0.5 rounded-full ${user?.isActive ? 'bg-green-400/10 text-green-400' : 'bg-red-400/10 text-red-400'}`}>
                      {user?.isActive ? 'Active' : 'Suspended'}
                    </span>
                    <span className={`text-xs px-2 py-0.5 rounded-full ${
                      user?.kycStatus === 'APPROVED' ? 'bg-green-400/10 text-green-400' :
                      user?.kycStatus === 'PENDING' ? 'bg-yellow-400/10 text-yellow-400' :
                      'bg-gray-400/10 text-gray-400'
                    }`}>KYC: {user?.kycStatus}</span>
                    {user?.role === 'ADMIN' && <span className="text-xs px-2 py-0.5 rounded-full bg-purple-400/10 text-purple-400">ADMIN</span>}
                  </div>
                </div>
                <div className="flex items-center gap-2">
              {user?.role !== 'ADMIN' && (
                  <button onClick={toggleActive}
                    className={`flex items-center gap-1.5 text-xs px-3 py-2 rounded-xl border transition-all ${
                      user?.isActive
                        ? 'border-red-500/30 text-red-400 hover:bg-red-400/10'
                        : 'border-green-500/30 text-green-400 hover:bg-green-400/10'
                    }`}>
                    {user?.isActive ? <><UserX size={13} /> Suspend</> : <><UserCheck size={13} /> Activate</>}
                  </button>
                )}
                {user?.role !== 'ADMIN' && user?.kycStatus !== 'APPROVED' && (
                  <button onClick={async () => {
                    const res = await fetch('/api/admin/users', {
                      method: 'PATCH',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ userId, action: 'forceKycApprove' }),
                    })
                    if (res.ok) {
                      toast.success('KYC force-approved')
                      const updated = await fetch(`/api/admin/users/detail?userId=${userId}`).then(r => r.json())
                      setUser(updated); onRefresh()
                    }
                  }}
                    className="flex items-center gap-1.5 text-xs px-3 py-2 rounded-xl border border-green-500/30 text-green-400 hover:bg-green-400/10 transition-all">
                    <FileCheck size={13} /> Force KYC ✓
                  </button>
                )}
                {user?.role !== 'ADMIN' && (
                  <button onClick={toggleWithdrawalAccess}
                    className={`flex items-center gap-1.5 text-xs px-3 py-2 rounded-xl border transition-all ${user?.withdrawalAccessOverride ? 'border-yellow-500/30 text-yellow-400 hover:bg-yellow-400/10' : 'border-cyan-500/30 text-cyan-400 hover:bg-cyan-400/10'}`}>
                    <ArrowUpCircle size={13} /> {user?.withdrawalAccessOverride ? 'Disable Withdrawals' : 'Enable Withdrawals'}
                  </button>
                )}
              </div>
              </div>

              {/* Balance grid */}
              <div className="grid grid-cols-4 gap-3 mt-4">
                {[
                  { label: 'Balance', value: formatCurrency(user?.balance || 0), color: '#c9a84c' },
                  { label: 'Deposited', value: formatCurrency(user?.totalDeposited || 0), color: '#60a5fa' },
                  { label: 'Profit', value: formatCurrency(user?.totalProfit || 0), color: '#34d399' },
                  { label: 'Withdrawn', value: formatCurrency(user?.totalWithdrawn || 0), color: '#f87171' },
                ].map(s => (
                  <div key={s.label} className="bg-[#12121f] border border-[#1e1e35] rounded-xl p-3 text-center">
                    <div className="text-xs text-gray-500 mb-1">{s.label}</div>
                    <div className="text-sm font-bold" style={{ color: s.color }}>{s.value}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Action buttons */}
            <div className="px-6 py-5 border-b border-[#1e1e35]">
              <div className="text-xs font-semibold uppercase tracking-widest text-gray-500 mb-3">Admin Actions</div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { id: 'credit', label: 'Credit Balance', icon: PlusCircle, color: '#34d399', bg: 'bg-green-400/10 border-green-400/20 hover:bg-green-400/15', active: 'bg-green-400/20 border-green-400/40 text-green-400' },
                  { id: 'creditApx', label: 'Credit APX', icon: Coins, color: '#22d3ee', bg: 'bg-cyan-400/10 border-cyan-400/20 hover:bg-cyan-400/15', active: 'bg-cyan-400/20 border-cyan-400/40 text-cyan-400' },
                  { id: 'debit', label: 'Debit Balance', icon: MinusCircle, color: '#f87171', bg: 'bg-red-400/10 border-red-400/20 hover:bg-red-400/15', active: 'bg-red-400/20 border-red-400/40 text-red-400' },
                  { id: 'invest', label: 'Assign Plan', icon: TrendingUp, color: '#c9a84c', bg: 'bg-[#c9a84c]/10 border-[#c9a84c]/20 hover:bg-[#c9a84c]/15', active: 'bg-[#c9a84c]/20 border-[#c9a84c]/40 text-[#c9a84c]' },
                ].map(btn => {
                  const Icon = btn.icon
                  const isActive = activeAction === btn.id
                  return (
                    <button key={btn.id}
                      onClick={() => setActiveAction(isActive ? null : btn.id as any)}
                      className={`flex flex-col items-center gap-2 py-4 px-3 rounded-xl border text-xs font-semibold transition-all ${isActive ? btn.active : `${btn.bg} text-gray-300`}`}>
                      <Icon size={18} style={{ color: isActive ? undefined : btn.color }} />
                      {btn.label}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Action form panel */}
            {activeAction && (
              <div className="px-6 py-5 border-b border-[#1e1e35] bg-[#0a0a14]">
                {(activeAction === 'credit' || activeAction === 'debit' || activeAction === 'creditApx') && (
                  <div className="space-y-4">
                    <h3 className="font-semibold text-sm flex items-center gap-2">
                      {activeAction === 'creditApx' ? <Coins size={15} className="text-cyan-400" /> : activeAction === 'credit' ? <PlusCircle size={15} className="text-green-400" /> : <MinusCircle size={15} className="text-red-400" />}
                      {activeAction === 'creditApx' ? 'Credit APX Rewards' : activeAction === 'credit' ? 'Credit Balance' : 'Debit Balance'}
                      <span className="text-gray-500 font-normal">→ {user?.fullName}</span>
                    </h3>
                    <div>
                        <label className="block text-xs text-gray-400 mb-1.5">Amount ({activeAction === 'creditApx' ? 'APX' : 'USD'}) *</label>
                        <div className="relative">
                        <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400">{activeAction === 'creditApx' ? 'APX' : '$'}</span>
                        <input type="number" min="0.01" value={adjAmount} onChange={e => setAdjAmount(e.target.value)}
                          placeholder="0.00" autoFocus
                          className="w-full bg-[#12121f] border border-[#1e1e35] rounded-xl pl-8 pr-4 py-3 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-[#c9a84c]" />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs text-gray-400 mb-1.5">Reason / Note (shown to user)</label>
                      <input type="text" value={adjNote} onChange={e => setAdjNote(e.target.value)}
                        placeholder="e.g. Bonus reward, correction, promotion..."
                        className="w-full bg-[#12121f] border border-[#1e1e35] rounded-xl px-4 py-3 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-[#c9a84c]" />
                    </div>
                    {activeAction === 'debit' && adjAmount && (
                      <div className={`text-xs px-3 py-2 rounded-lg ${parseFloat(adjAmount) > user?.balance ? 'bg-red-400/10 text-red-400' : 'bg-[#12121f] text-gray-400'}`}>
                        Current balance: {formatCurrency(user?.balance || 0)}
                        {parseFloat(adjAmount) > user?.balance && ' — insufficient funds to debit this amount'}
                      </div>
                    )}
                    <div className="flex gap-3">
                      <button onClick={() => setActiveAction(null)} className="flex-1 py-2.5 rounded-xl border border-[#1e1e35] text-gray-400 text-sm">Cancel</button>
                      <button onClick={doAction} disabled={actionLoading || !adjAmount}
                        className={`flex-1 py-2.5 rounded-xl text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-50 ${
                          activeAction === 'credit' ? 'bg-green-500 text-white hover:bg-green-400' : 'bg-red-500 text-white hover:bg-red-400'
                        }`}>
                        {actionLoading ? <Loader2 size={14} className="animate-spin" /> : null}
                        {activeAction === 'creditApx' ? `Credit ${adjAmount || '0'} APX` : activeAction === 'credit' ? `Credit $${adjAmount || '0'}` : `Debit $${adjAmount || '0'}`}
                      </button>
                    </div>
                  </div>
                )}

                {activeAction === 'invest' && (
                  <div className="space-y-4">
                    <h3 className="font-semibold text-sm flex items-center gap-2">
                      <TrendingUp size={15} className="text-[#c9a84c]" />
                      Assign Investment Plan
                      <span className="text-gray-500 font-normal">→ {user?.fullName}</span>
                    </h3>
                    <div>
                      <label className="block text-xs text-gray-400 mb-1.5">Select Plan *</label>
                      <select value={investPlanId} onChange={e => { setInvestPlanId(e.target.value); setInvestAmount('') }}
                        className="w-full bg-[#12121f] border border-[#1e1e35] rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-[#c9a84c]">
                        {plans.map(p => (
                          <option key={p.id} value={p.id}>
                            {p.name} — {p.roiPercent}% ROI in {p.durationDays}d (${p.minAmount}–${p.maxAmount})
                          </option>
                        ))}
                      </select>
                    </div>
                    {selectedPlan && (
                      <div className="grid grid-cols-3 gap-2 text-xs text-center">
                        {[
                          { label: 'ROI', value: `${selectedPlan.roiPercent}%`, color: '#c9a84c' },
                          { label: 'Duration', value: `${selectedPlan.durationDays}d`, color: '#60a5fa' },
                          { label: 'Range', value: `$${selectedPlan.minAmount}+`, color: '#34d399' },
                        ].map(s => (
                          <div key={s.label} className="bg-[#12121f] border border-[#1e1e35] rounded-lg py-2">
                            <div className="text-gray-500 mb-0.5">{s.label}</div>
                            <div className="font-bold" style={{ color: s.color }}>{s.value}</div>
                          </div>
                        ))}
                      </div>
                    )}
                    <div>
                      <label className="block text-xs text-gray-400 mb-1.5">
                        Investment Amount (USD) *
                        {selectedPlan && <span className="text-gray-600 ml-1">Min: ${selectedPlan.minAmount} · Max: ${selectedPlan.maxAmount}</span>}
                      </label>
                      <div className="relative">
                        <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400">$</span>
                        <input type="number" value={investAmount} onChange={e => setInvestAmount(e.target.value)}
                          min={selectedPlan?.minAmount} max={selectedPlan?.maxAmount}
                          placeholder={selectedPlan ? String(selectedPlan.minAmount) : '0'}
                          className="w-full bg-[#12121f] border border-[#1e1e35] rounded-xl pl-8 pr-4 py-3 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-[#c9a84c]" />
                      </div>
                    </div>

                    {investAmount && selectedPlan && parseFloat(investAmount) > 0 && (
                      <div className="bg-[#12121f] border border-[#1e1e35] rounded-xl p-3 text-xs space-y-2">
                        <div className="flex justify-between text-gray-400">
                          <span>Investment</span><span className="text-white font-bold">{formatCurrency(parseFloat(investAmount))}</span>
                        </div>
                        <div className="flex justify-between text-gray-400">
                          <span>Expected Profit</span><span className="text-green-400 font-bold">+{formatCurrency(parseFloat(investAmount) * selectedPlan.roiPercent / 100)}</span>
                        </div>
                        <div className="flex justify-between text-gray-400">
                          <span>Total Return</span><span className="text-[#c9a84c] font-bold">{formatCurrency(parseFloat(investAmount) * (1 + selectedPlan.roiPercent / 100))}</span>
                        </div>
                      </div>
                    )}

                    {/* Bypass balance toggle */}
                    <div className="flex items-center justify-between bg-[#12121f] border border-[#1e1e35] rounded-xl px-4 py-3">
                      <div>
                        <div className="text-sm font-medium">Bypass Balance Check</div>
                        <div className="text-xs text-gray-500 mt-0.5">Assign investment even if user lacks balance (admin funded)</div>
                      </div>
                      <button onClick={() => setBypassBalance(!bypassBalance)}
                        className={`flex-shrink-0 transition-colors ${bypassBalance ? 'text-[#c9a84c]' : 'text-gray-600'}`}>
                        {bypassBalance ? <ToggleRight size={28} /> : <ToggleLeft size={28} />}
                      </button>
                    </div>

                    {!bypassBalance && investAmount && user?.balance < parseFloat(investAmount) && (
                      <div className="flex items-center gap-2 bg-yellow-500/10 border border-yellow-500/20 rounded-xl px-3 py-2.5 text-yellow-400 text-xs">
                        <AlertTriangle size={13} /> User balance ({formatCurrency(user?.balance)}) is less than investment amount. Enable bypass or credit balance first.
                      </div>
                    )}

                    <div className="flex gap-3">
                      <button onClick={() => setActiveAction(null)} className="flex-1 py-2.5 rounded-xl border border-[#1e1e35] text-gray-400 text-sm">Cancel</button>
                      <button onClick={doAction} disabled={actionLoading || !investAmount || !investPlanId}
                        className="flex-1 btn-gold py-2.5 rounded-xl text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-50">
                        {actionLoading ? <Loader2 size={14} className="animate-spin" /> : <TrendingUp size={14} />}
                        Assign Investment
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Investments list */}
            <div className="px-6 py-5 border-b border-[#1e1e35]">
              <div className="text-xs font-semibold uppercase tracking-widest text-gray-500 mb-3 flex items-center gap-2">
                <ListOrdered size={13} /> Investments ({user?.investments?.length || 0})
              </div>
              {user?.investments?.length === 0 ? (
                <p className="text-gray-600 text-xs">No investments yet</p>
              ) : (
                <div className="space-y-2">
                  {user?.investments?.slice(0, 8).map((inv: any) => (
                    <div key={inv.id} className="flex items-center justify-between bg-[#0a0a14] border border-[#1e1e35] rounded-xl px-4 py-3">
                      <div>
                        <div className="text-sm font-medium">{inv.plan?.name}</div>
                        <div className="text-gray-500 text-xs">{formatDate(inv.createdAt)}</div>
                      </div>
                      <div className="text-right">
                        <div className="text-sm font-bold">{formatCurrency(inv.amount)}</div>
                        <div className="text-green-400 text-xs">+{formatCurrency(inv.expectedProfit)}</div>
                        <span className={`text-xs px-1.5 py-0.5 rounded-full mt-0.5 inline-block ${
                          inv.status === 'ACTIVE' ? 'bg-blue-400/10 text-blue-400' :
                          inv.status === 'COMPLETED' ? 'bg-green-400/10 text-green-400' :
                          'bg-gray-400/10 text-gray-400'}`}>
                          {inv.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Transactions list */}
            <div className="px-6 py-5">
              <div className="text-xs font-semibold uppercase tracking-widest text-gray-500 mb-3 flex items-center gap-2">
                <Receipt size={13} /> Recent Transactions
              </div>
              {user?.transactions?.length === 0 ? (
                <p className="text-gray-600 text-xs">No transactions yet</p>
              ) : (
                <div className="space-y-2">
                  {user?.transactions?.slice(0, 8).map((tx: any) => (
                    <div key={tx.id} className="flex items-center justify-between bg-[#0a0a14] border border-[#1e1e35] rounded-xl px-4 py-3">
                      <div>
                        <div className="text-sm capitalize font-medium">{tx.type.replace(/_/g, ' ').toLowerCase()}</div>
                        <div className="text-gray-500 text-xs">{formatDate(tx.createdAt)}</div>
                        {tx.note && <div className="text-gray-600 text-xs mt-0.5 max-w-[160px] truncate">{tx.note}</div>}
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="text-right">
                          <div className="text-sm font-bold">{tx.currency === 'APX' ? `${Number(tx.amount).toLocaleString('en-US', { maximumFractionDigits: 8 })} APX` : formatCurrency(tx.amount)}</div>
                          <StatusBadge status={tx.status} />
                        </div>
                        <div className="flex gap-1">
                          <button title="Edit transaction details" disabled={actionLoading} onClick={() => { setEditingTransaction(tx); setTransactionNote(tx.note || ''); setTransactionAdminNote(tx.adminNote || ''); setTransactionTxHash(tx.txHash || tx.txProofHash || '') }} className="rounded-lg border border-[#1e1e35] p-2 text-gray-500 hover:border-[#c9a84c]/50 hover:text-[#c9a84c] disabled:opacity-50"><Edit2 size={13} /></button>
                          <button title="Remove from history" disabled={actionLoading} onClick={() => deleteTransaction(tx)} className="rounded-lg border border-red-500/20 p-2 text-gray-500 hover:border-red-500/50 hover:text-red-400 disabled:opacity-50"><Trash2 size={13} /></button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
      {editingTransaction && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-[#1e1e35] bg-[#12121f] p-6 shadow-2xl">
            <div className="flex items-start justify-between">
              <div><p className="text-xs uppercase tracking-widest text-[#c9a84c]">Historical transaction</p><h3 className="mt-1 text-lg font-bold">Edit transaction details</h3><p className="mt-1 text-xs text-gray-500">Amount, currency, status, and dates are locked to preserve accounting history.</p></div>
              <button onClick={() => setEditingTransaction(null)} className="text-gray-500 hover:text-white"><X size={18} /></button>
            </div>
            <div className="mt-5 space-y-3">
              <label className="block text-xs text-gray-400">User-facing note<input value={transactionNote} onChange={e => setTransactionNote(e.target.value)} className="mt-1 w-full rounded-xl border border-[#1e1e35] bg-[#0a0a14] px-3 py-2.5 text-sm text-white outline-none focus:border-[#c9a84c]" /></label>
              <label className="block text-xs text-gray-400">Admin note<input value={transactionAdminNote} onChange={e => setTransactionAdminNote(e.target.value)} className="mt-1 w-full rounded-xl border border-[#1e1e35] bg-[#0a0a14] px-3 py-2.5 text-sm text-white outline-none focus:border-[#c9a84c]" /></label>
              <label className="block text-xs text-gray-400">Transaction hash<input value={transactionTxHash} onChange={e => setTransactionTxHash(e.target.value)} className="mt-1 w-full rounded-xl border border-[#1e1e35] bg-[#0a0a14] px-3 py-2.5 font-mono text-xs text-white outline-none focus:border-[#c9a84c]" /></label>
            </div>
            <div className="mt-5 flex gap-3"><button onClick={() => setEditingTransaction(null)} className="flex-1 rounded-xl border border-[#1e1e35] px-4 py-2.5 text-sm text-gray-400">Cancel</button><button onClick={editTransaction} disabled={actionLoading} className="flex-1 rounded-xl bg-[#c9a84c] px-4 py-2.5 text-sm font-bold text-[#0a0a14] disabled:opacity-50">{actionLoading ? 'Saving…' : 'Save changes'}</button></div>
          </div>
        </div>
      )}
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────
// Deposits Tab
// ─────────────────────────────────────────────────────────────────────
function DepositsTab() {
  const [deposits, setDeposits] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('PENDING')
  const [reviewing, setReviewing] = useState<any>(null)
  const [actionLoading, setActionLoading] = useState(false)

  const fetch_ = useCallback(async () => {
    setLoading(true)
    const res = await fetch(`/api/admin/transactions?type=DEPOSIT&status=${filter}`)
    const data = await res.json()
    setDeposits(data.transactions || [])
    setLoading(false)
  }, [filter])

  useEffect(() => { fetch_() }, [fetch_])

  const handleReview = async (action: 'approve' | 'reject', note: string) => {
    setActionLoading(true)
    const res = await fetch('/api/admin/transactions', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ transactionId: reviewing.id, action, adminNote: note }),
    })
    const data = await res.json()
    if (res.ok) { toast.success(data.message); setReviewing(null); fetch_() } else toast.error(data.error)
    setActionLoading(false)
  }

  return (
    <div className="space-y-5">
      <div className="flex gap-2 flex-wrap">
        {['PENDING', 'APPROVED', 'REJECTED', 'ALL'].map(s => (
          <button key={s} onClick={() => setFilter(s)}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all ${filter === s ? 'bg-[#c9a84c] text-[#0a0a14]' : 'bg-[#12121f] border border-[#1e1e35] text-gray-400 hover:text-white'}`}>
            {s}
          </button>
        ))}
      </div>
      <div className="card-dark overflow-hidden">
        {loading ? <div className="flex items-center justify-center h-40"><Spinner /></div> :
          deposits.length === 0 ? <div className="text-center py-16 text-gray-600"><ArrowDownCircle size={36} className="mx-auto mb-3 opacity-30" /><p>No deposits found</p></div> : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-[#0a0a14]"><tr>{['User', 'Amount', 'Currency', 'TX Hash', 'Status', 'Date', 'Action'].map(h => (
                <th key={h} className="text-left px-5 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">{h}</th>
              ))}</tr></thead>
              <tbody className="divide-y divide-[#1e1e35]">
                {deposits.map((d: any) => (
                  <tr key={d.id} className="hover:bg-white/2">
                    <td className="px-5 py-4"><div className="font-medium text-sm">{d.user?.fullName}</div><div className="text-gray-500 text-xs">{d.user?.email}</div></td>
                    <td className="px-5 py-4 font-bold text-[#c9a84c] text-sm">{formatCurrency(d.amount)}</td>
                    <td className="px-5 py-4 text-sm text-gray-300">{d.currency}</td>
                    <td className="px-5 py-4"><code className="text-xs text-gray-400 bg-[#0a0a14] px-2 py-1 rounded">{d.txHash ? `${d.txHash.slice(0, 14)}…` : '—'}</code></td>
                    <td className="px-5 py-4"><StatusBadge status={d.status} /></td>
                    <td className="px-5 py-4 text-xs text-gray-500">{formatDate(d.createdAt)}</td>
                    <td className="px-5 py-4">
                      {d.status === 'PENDING' ? (
                        <button onClick={() => setReviewing(d)} className="flex items-center gap-1.5 text-xs bg-[#c9a84c]/10 text-[#c9a84c] border border-[#c9a84c]/30 px-3 py-1.5 rounded-lg hover:bg-[#c9a84c]/20 transition-all">
                          <Eye size={12} /> Review
                        </button>
                      ) : <span className="text-gray-600 text-xs">{d.adminNote || '—'}</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {reviewing && (
        <ReviewModal title={`Review Deposit — ${formatCurrency(reviewing.amount)}`} subtitle={`From ${reviewing.user?.fullName}`}
          onClose={() => setReviewing(null)} onApprove={n => handleReview('approve', n)} onReject={n => handleReview('reject', n)} loading={actionLoading}>
          <div className="bg-[#0a0a14] rounded-xl p-4 space-y-2.5 text-sm">
            {[['User', reviewing.user?.fullName], ['Amount', formatCurrency(reviewing.amount)], ['Currency', reviewing.currency], ['TX Hash', reviewing.txHash || 'N/A'], ['Submitted', formatDate(reviewing.createdAt)]].map(([l, v]) => (
              <div key={l as string} className="flex justify-between"><span className="text-gray-500">{l}</span><span className="font-medium">{v}</span></div>
            ))}
          </div>
          {reviewing.proofImageUrl && <a href={reviewing.proofImageUrl} target="_blank" rel="noopener noreferrer" className="text-[#c9a84c] text-xs underline">View proof image ↗</a>}
        </ReviewModal>
      )}
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────
// Withdrawals Tab
// ─────────────────────────────────────────────────────────────────────
function WithdrawalsTab() {
  const [withdrawals, setWithdrawals] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('PENDING')
  const [reviewing, setReviewing] = useState<any>(null)
  const [actionLoading, setActionLoading] = useState(false)
  const [txProofHash, setTxProofHash] = useState('')

  const fetch_ = useCallback(async () => {
    setLoading(true)
    const res = await fetch(`/api/admin/transactions?type=WITHDRAWAL&status=${filter}`)
    const data = await res.json()
    setWithdrawals(data.transactions || [])
    setLoading(false)
  }, [filter])

  useEffect(() => { fetch_() }, [fetch_])

  const handleReview = async (action: 'approve' | 'reject', note: string) => {
    setActionLoading(true)
    const res = await fetch('/api/admin/transactions', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        transactionId: reviewing.id,
        action,
        adminNote: note,
        txProofHash: action === 'approve' ? txProofHash.trim() || undefined : undefined,
      }),
    })
    const data = await res.json()
    if (res.ok) {
      toast.success(data.message)
      setReviewing(null)
      setTxProofHash('')
      fetch_()
    } else {
      toast.error(data.error)
    }
    setActionLoading(false)
  }

  return (
    <div className="space-y-5">
      <div className="bg-yellow-500/10 border border-yellow-500/20 rounded-xl p-4 flex items-start gap-3">
        <AlertTriangle size={16} className="text-yellow-400 flex-shrink-0 mt-0.5" />
        <p className="text-yellow-400 text-xs"><strong>Important:</strong> Approving means you have already sent the crypto. Rejecting refunds the user&apos;s balance automatically.</p>
      </div>
      <div className="flex gap-2 flex-wrap">
        {['PENDING', 'APPROVED', 'REJECTED', 'ALL'].map(s => (
          <button key={s} onClick={() => setFilter(s)}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all ${filter === s ? 'bg-[#c9a84c] text-[#0a0a14]' : 'bg-[#12121f] border border-[#1e1e35] text-gray-400 hover:text-white'}`}>
            {s}
          </button>
        ))}
      </div>
      <div className="card-dark overflow-hidden">
        {loading ? <div className="flex items-center justify-center h-40"><Spinner /></div> :
          withdrawals.length === 0 ? <div className="text-center py-16 text-gray-600"><ArrowUpCircle size={36} className="mx-auto mb-3 opacity-30" /><p>No withdrawals found</p></div> : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-[#0a0a14]"><tr>{['User', 'Amount', 'Currency', 'Wallet', 'TX Proof', 'Status', 'Date', 'Action'].map(h => (
                <th key={h} className="text-left px-5 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">{h}</th>
              ))}</tr></thead>
              <tbody className="divide-y divide-[#1e1e35]">
                {withdrawals.map((w: any) => (
                  <tr key={w.id} className="hover:bg-white/2">
                    <td className="px-5 py-4"><div className="font-medium text-sm">{w.user?.fullName}</div><div className="text-gray-500 text-xs">{w.user?.email}</div></td>
                    <td className="px-5 py-4 font-bold text-orange-400 text-sm">{formatCurrency(w.amount)}</td>
                    <td className="px-5 py-4 text-sm text-gray-300">{w.currency}</td>
                    <td className="px-5 py-4"><code className="text-xs text-gray-400 max-w-[120px] block truncate">{w.walletAddress || '—'}</code></td>
                    <td className="px-5 py-4"><code className="text-xs text-gray-400 max-w-[140px] block truncate">{w.txProofHash || '—'}</code></td>
                    <td className="px-5 py-4"><StatusBadge status={w.status} /></td>
                    <td className="px-5 py-4 text-xs text-gray-500">{formatDate(w.createdAt)}</td>
                    <td className="px-5 py-4">
                      {w.status === 'PENDING' ? (
                        <button onClick={() => { setReviewing(w); setTxProofHash('') }} className="flex items-center gap-1.5 text-xs bg-orange-400/10 text-orange-400 border border-orange-400/30 px-3 py-1.5 rounded-lg hover:bg-orange-400/20 transition-all">
                          <Eye size={12} /> Review
                        </button>
                      ) : <span className="text-gray-600 text-xs">{w.adminNote || '—'}</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {reviewing && (
        <ReviewModal title={`Review Withdrawal — ${formatCurrency(reviewing.amount)}`} subtitle={`${reviewing.user?.fullName} · ${reviewing.currency}`}
          onClose={() => { setReviewing(null); setTxProofHash('') }} onApprove={n => handleReview('approve', n)} onReject={n => handleReview('reject', n)} loading={actionLoading}>
          <div className="bg-[#0a0a14] rounded-xl p-4 space-y-2.5 text-sm">
            {[['User', reviewing.user?.fullName], ['Amount', formatCurrency(reviewing.amount)], ['Currency', reviewing.currency], ['Wallet', reviewing.walletAddress], ['Requested', formatDate(reviewing.createdAt)]].map(([l, v]) => (
              <div key={l as string} className="flex justify-between items-start gap-2"><span className="text-gray-500 flex-shrink-0">{l}</span><span className="font-medium text-right break-all">{v}</span></div>
            ))}
          </div>
          <div>
            <label className="block text-xs text-gray-400 mb-1.5">Blockchain TX Proof Hash (required to prove payout)</label>
            <input
              type="text"
              value={txProofHash}
              onChange={e => setTxProofHash(e.target.value)}
              placeholder="0x..."
              className="w-full bg-[#0a0a14] border border-[#1e1e35] rounded-xl px-4 py-3 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-[#c9a84c]"
            />
          </div>
        </ReviewModal>
      )}
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────
// KYC Tab
// ─────────────────────────────────────────────────────────────────────
function KycTab() {
  const [submissions, setSubmissions] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('PENDING')
  const [reviewing, setReviewing] = useState<any>(null)
  const [actionLoading, setActionLoading] = useState(false)

  const fetch_ = useCallback(async () => {
    setLoading(true)
    const res = await fetch(`/api/admin/kyc?status=${filter}`)
    const data = await res.json()
    setSubmissions(data.submissions || [])
    setLoading(false)
  }, [filter])

  useEffect(() => { fetch_() }, [fetch_])

  const handleReview = async (action: 'approve' | 'reject', note: string) => {
    setActionLoading(true)
    const res = await fetch('/api/admin/kyc', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ submissionId: reviewing.id, action, adminNote: note }),
    })
    const data = await res.json()
    if (res.ok) { toast.success(data.message); setReviewing(null); fetch_() } else toast.error(data.error)
    setActionLoading(false)
  }

  const KYC_COLOR: Record<string, string> = { APPROVED: 'text-green-400 bg-green-400/10', PENDING: 'text-yellow-400 bg-yellow-400/10', REJECTED: 'text-red-400 bg-red-400/10', NONE: 'text-gray-400 bg-gray-400/10' }

  return (
    <div className="space-y-5">
      <div className="flex gap-2 flex-wrap">
        {['PENDING', 'APPROVED', 'REJECTED', 'ALL'].map(s => (
          <button key={s} onClick={() => setFilter(s)}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all ${filter === s ? 'bg-[#c9a84c] text-[#0a0a14]' : 'bg-[#12121f] border border-[#1e1e35] text-gray-400 hover:text-white'}`}>
            {s}
          </button>
        ))}
      </div>
      <div className="card-dark overflow-hidden">
        {loading ? <div className="flex items-center justify-center h-40"><Spinner /></div> :
          submissions.length === 0 ? <div className="text-center py-16 text-gray-600"><FileCheck size={36} className="mx-auto mb-3 opacity-30" /><p>No KYC submissions</p></div> : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-[#0a0a14]"><tr>{['User', 'Doc Type', 'Doc Number', 'Status', 'Submitted', 'Action'].map(h => (
                <th key={h} className="text-left px-5 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">{h}</th>
              ))}</tr></thead>
              <tbody className="divide-y divide-[#1e1e35]">
                {submissions.map((s: any) => (
                  <tr key={s.id} className="hover:bg-white/2">
                    <td className="px-5 py-4"><div className="font-medium text-sm">{s.user?.fullName}</div><div className="text-gray-500 text-xs">{s.user?.email}</div></td>
                    <td className="px-5 py-4 text-sm text-gray-300 capitalize">{s.documentType.replace(/_/g, ' ')}</td>
                    <td className="px-5 py-4"><code className="text-xs text-gray-400">{s.documentNumber}</code></td>
                    <td className="px-5 py-4"><span className={`text-xs px-2.5 py-1 rounded-full font-medium ${KYC_COLOR[s.status]}`}>{s.status}</span></td>
                    <td className="px-5 py-4 text-xs text-gray-500">{formatDate(s.submittedAt)}</td>
                    <td className="px-5 py-4">
                      {s.status === 'PENDING' ? (
                        <button onClick={() => setReviewing(s)} className="flex items-center gap-1.5 text-xs bg-blue-400/10 text-blue-400 border border-blue-400/30 px-3 py-1.5 rounded-lg hover:bg-blue-400/20">
                          <Eye size={12} /> Review
                        </button>
                      ) : <span className="text-gray-600 text-xs">{s.adminNote || '—'}</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {reviewing && (
        <ReviewModal title="Review KYC Submission" subtitle={`${reviewing.user?.fullName} · ${reviewing.documentType?.replace(/_/g, ' ') ?? ''}`}
          onClose={() => setReviewing(null)} onApprove={n => handleReview('approve', n)} onReject={n => handleReview('reject', n)} loading={actionLoading}>
          <div className="bg-[#0a0a14] rounded-xl p-4 space-y-2 text-sm">
            {[['Name', reviewing.user?.fullName], ['Email', reviewing.user?.email], ['Document', reviewing.documentType?.replace(/_/g, ' ') ?? ''], ['Number', reviewing.documentNumber]].map(([l, v]) => (
              <div key={l as string} className="flex justify-between"><span className="text-gray-500">{l}</span><span>{v}</span></div>
            ))}
          </div>
          <div className="grid grid-cols-3 gap-2">
            {[{ label: 'Front', url: reviewing.frontImageUrl }, { label: 'Back', url: reviewing.backImageUrl }, { label: 'Selfie', url: reviewing.selfieUrl }].filter(i => i.url).map(({ label, url }) => (
              <a key={label} href={url} target="_blank" rel="noopener noreferrer" className="block bg-[#0a0a14] border border-[#1e1e35] rounded-xl p-3 text-center hover:border-[#c9a84c]/40 transition-all">
                <div className="text-xs text-gray-500 mb-1">{label}</div><div className="text-[#c9a84c] text-xs">View ↗</div>
              </a>
            ))}
          </div>
        </ReviewModal>
      )}
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────
// Users Tab — with drawer
// ─────────────────────────────────────────────────────────────────────
function UsersTab() {
  const [users, setUsers] = useState<any[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [search, setSearch] = useState('')
  const [drawerUserId, setDrawerUserId] = useState<string | null>(null)
  const [showCreate, setShowCreate] = useState(false)

  const fetch_ = useCallback(async (q = '') => {
    setLoading(true)
    setLoadError('')
    const controller = new AbortController()
    const timeout = window.setTimeout(() => controller.abort(), 15000)
    try {
      const res = await fetch(`/api/admin/users?search=${encodeURIComponent(q)}`, { signal: controller.signal })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Unable to load users')
      setUsers(data.users || [])
      setTotal(data.total || 0)
    } catch (error: any) {
      setUsers([])
      setTotal(0)
      setLoadError(error?.name === 'AbortError' ? 'The user request timed out. Please try again.' : (error?.message || 'Unable to load users'))
    } finally {
      window.clearTimeout(timeout)
      setLoading(false)
    }
  }, [])

  useEffect(() => { fetch_() }, [fetch_])

  const KYC_COLOR: Record<string, string> = { APPROVED: 'text-green-400', PENDING: 'text-yellow-400', REJECTED: 'text-red-400', NONE: 'text-gray-500' }

  return (
    <div className="space-y-5">
      {showCreate && <CreateUserModal onClose={() => setShowCreate(false)} onCreated={() => fetch_(search)} />}
      <div className="flex gap-3 flex-wrap items-center justify-between">
        <div className="flex gap-3 flex-1 flex-wrap">
        <div className="relative flex-1 min-w-[200px]">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
          <input type="text" value={search} onChange={e => setSearch(e.target.value)} onKeyDown={e => e.key === 'Enter' && fetch_(search)}
            placeholder="Search by name or email..."
            className="w-full bg-[#12121f] border border-[#1e1e35] rounded-xl pl-9 pr-4 py-2.5 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-[#c9a84c]" />
        </div>
        <button onClick={() => fetch_(search)} className="btn-gold text-xs px-5 py-2.5 rounded-xl">Search</button>
        </div>
        <button onClick={() => setShowCreate(true)} className="btn-gold text-xs px-5 py-2.5 rounded-xl flex items-center gap-1.5 flex-shrink-0">
          <UserPlus size={13} /> Create User
        </button>
      </div>
      <div className="card-dark overflow-hidden">
        <div className="px-5 py-4 border-b border-[#1e1e35] text-xs text-gray-500">Showing {users.length} of {total} users</div>
        {loading ? <div className="flex items-center justify-center h-40"><Spinner /></div> : loadError ? (
          <div className="flex flex-col items-center justify-center gap-3 h-40 px-6 text-center">
            <AlertTriangle className="text-red-400" size={22} />
            <p className="text-sm text-red-300">{loadError}</p>
            <button onClick={() => fetch_(search)} className="text-xs text-[#c9a84c] hover:underline">Retry</button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-[#0a0a14]"><tr>{['User', 'Balance', 'Deposited', 'KYC', 'Status', 'Joined', 'Actions'].map(h => (
                <th key={h} className="text-left px-5 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">{h}</th>
              ))}</tr></thead>
              <tbody className="divide-y divide-[#1e1e35]">
                {users.map((u: any) => (
                  <tr key={u.id} className="hover:bg-white/2">
                    <td className="px-5 py-4"><div className="font-medium text-sm">{u.fullName}</div><div className="text-gray-500 text-xs">{u.email}</div>{u.role === 'ADMIN' && <span className="text-purple-400 text-xs font-bold">ADMIN</span>}</td>
                    <td className="px-5 py-4 font-bold text-[#c9a84c] text-sm">{formatCurrency(u.balance)}</td>
                    <td className="px-5 py-4 text-sm text-gray-300">{formatCurrency(u.totalDeposited)}</td>
                    <td className="px-5 py-4"><span className={`text-xs font-semibold ${KYC_COLOR[u.kycStatus || 'NONE']}`}>{u.kycStatus || 'NONE'}</span></td>
                    <td className="px-5 py-4"><span className={`text-xs px-2.5 py-1 rounded-full ${u.isActive ? 'bg-green-400/10 text-green-400' : 'bg-red-400/10 text-red-400'}`}>{u.isActive ? 'Active' : 'Suspended'}</span></td>
                    <td className="px-5 py-4 text-xs text-gray-500">{formatDate(u.createdAt)}</td>
                    <td className="px-5 py-4">
                      <button onClick={() => setDrawerUserId(u.id)}
                        className="flex items-center gap-1.5 text-xs bg-[#c9a84c]/10 text-[#c9a84c] border border-[#c9a84c]/30 px-3 py-1.5 rounded-lg hover:bg-[#c9a84c]/20 transition-all">
                        <Wallet size={12} /> Manage
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {drawerUserId && (
        <UserDrawer userId={drawerUserId} onClose={() => setDrawerUserId(null)} onRefresh={() => fetch_(search)} />
      )}
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────
// ROI Tab
// ─────────────────────────────────────────────────────────────────────
function RoiTab() {
  const [logs, setLogs] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [triggering, setTriggering] = useState(false)

  useEffect(() => {
    fetch('/api/admin/roi-logs').then(r => r.json()).then(d => { setLogs(d.logs || []); setLoading(false) })
  }, [])

  const triggerManual = async () => {
    setTriggering(true)
    try {
      const res = await fetch('/api/admin/trigger-roi', { method: 'POST' })
      const data = await res.json()
      if (res.ok) toast.success(`Maturity run: ${data.investmentsDone} processed · ${data.totalApxPaid?.toFixed(2)} APX credited · $${data.totalUsdPrincipalReturned?.toFixed(2)} principal returned`)
      else toast.error('ROI trigger failed — check server logs')
    } catch { toast.error('Failed to trigger ROI engine') }
    setTriggering(false)
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div><h3 className="font-bold">ROI Engine Logs</h3><p className="text-gray-500 text-sm">Runs hourly via Vercel Cron. Each row = one run.</p></div>
        <button onClick={triggerManual} disabled={triggering} className="btn-gold px-5 py-2.5 rounded-xl text-sm flex items-center gap-2 disabled:opacity-60">
          {triggering ? <Loader2 size={14} className="animate-spin" /> : <TrendingUp size={14} />} Trigger Manual Run
        </button>
      </div>
      <div className="card-dark overflow-hidden">
        {loading ? <div className="flex items-center justify-center h-40"><Spinner /></div> :
          logs.length === 0 ? <div className="text-center py-16 text-gray-600"><BarChart3 size={36} className="mx-auto mb-3 opacity-30" /><p>No ROI runs yet</p></div> : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-[#0a0a14]"><tr>{['Run Time', 'Found', 'Processed', 'ROI Basis (USD)', 'APX Credited', 'Principal Returned (USD)', 'Errors'].map(h => (
                <th key={h} className="text-left px-5 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">{h}</th>
              ))}</tr></thead>
              <tbody className="divide-y divide-[#1e1e35]">
                {logs.map((log: any) => (
                  <tr key={log.id} className="hover:bg-white/2">
                    <td className="px-5 py-4 text-xs text-gray-400">{formatDate(log.processedAt)}</td>
                    <td className="px-5 py-4 text-sm font-medium">{log.investmentsFound}</td>
                    <td className="px-5 py-4 text-sm font-medium text-green-400">{log.investmentsDone}</td>
                    <td className="px-5 py-4 font-bold text-[#c9a84c] text-sm">{formatCurrency(log.totalProfitPaid)}</td>
                    <td className="px-5 py-4 font-bold text-cyan-300 text-sm">{Number(log.totalApxPaid || 0).toLocaleString('en-US', { maximumFractionDigits: 8 })} APX</td>
                    <td className="px-5 py-4 font-bold text-blue-300 text-sm">{formatCurrency(log.totalUsdPrincipalReturned || 0)}</td>
                    <td className="px-5 py-4">{log.errors ? <span className="text-red-400 text-xs">{log.errors.slice(0, 60)}…</span> : <span className="text-green-400 text-xs">None</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────
// Overview Tab
// ─────────────────────────────────────────────────────────────────────
function OverviewTab() {
  const [stats, setStats] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  useEffect(() => { fetch('/api/admin/stats').then(r => r.json()).then(d => { setStats(d); setLoading(false) }) }, [])
  if (loading) return <div className="flex items-center justify-center h-40"><Spinner /></div>
  const cards = [
    { label: 'Total Users', value: stats?.totalUsers ?? 0, icon: Users, color: '#c9a84c' },
    { label: 'Total Deposits', value: formatCurrency(stats?.totalDeposits ?? 0), icon: ArrowDownCircle, color: '#60a5fa' },
    { label: 'Total Withdrawals', value: formatCurrency(stats?.totalWithdrawals ?? 0), icon: ArrowUpCircle, color: '#f87171' },
    { label: 'Total Profit Paid', value: formatCurrency(stats?.totalProfit ?? 0), icon: TrendingUp, color: '#34d399' },
    { label: 'Pending Deposits', value: stats?.pendingDeposits ?? 0, icon: Clock, color: '#fbbf24' },
    { label: 'Pending Withdrawals', value: stats?.pendingWithdrawals ?? 0, icon: Clock, color: '#fb923c' },
    { label: 'Pending KYC', value: stats?.pendingKyc ?? 0, icon: FileCheck, color: '#a78bfa' },
    { label: 'Active Investments', value: stats?.activeInvestments ?? 0, icon: BarChart3, color: '#2dd4bf' },
  ]
  return (
    <div className="space-y-6">
      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {cards.map(({ label, value, icon: Icon, color }) => (
          <div key={label} className="card-dark p-5">
            <div className="flex items-start justify-between mb-3">
              <div className="text-gray-500 text-xs uppercase tracking-wider">{label}</div>
              <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: `${color}15` }}><Icon size={18} style={{ color }} /></div>
            </div>
            <div className="text-2xl font-black" style={{ color }}>{value}</div>
          </div>
        ))}
      </div>
      {(stats?.pendingDeposits > 0 || stats?.pendingWithdrawals > 0 || stats?.pendingKyc > 0) && (
        <div className="bg-yellow-500/10 border border-yellow-500/20 rounded-2xl p-5">
          <div className="flex items-center gap-2 mb-3"><AlertTriangle size={16} className="text-yellow-400" /><span className="font-bold text-yellow-400 text-sm">Action Required</span></div>
          <div className="space-y-1.5 text-sm text-gray-400">
            {stats?.pendingDeposits > 0 && <div>→ <strong className="text-white">{stats.pendingDeposits}</strong> deposit{stats.pendingDeposits !== 1 ? 's' : ''} awaiting approval</div>}
            {stats?.pendingWithdrawals > 0 && <div>→ <strong className="text-white">{stats.pendingWithdrawals}</strong> withdrawal{stats.pendingWithdrawals !== 1 ? 's' : ''} awaiting processing</div>}
            {stats?.pendingKyc > 0 && <div>→ <strong className="text-white">{stats.pendingKyc}</strong> KYC submission{stats.pendingKyc !== 1 ? 's' : ''} awaiting review</div>}
          </div>
        </div>
      )}
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────
// Main Admin Page
// ─────────────────────────────────────────────────────────────────────
export default function AdminPage() {
  const { data: session, status } = useSession()
  const router = useRouter()
  const [activeTab, setActiveTab] = useState<Tab>('overview')

  useEffect(() => {
    if (status === 'unauthenticated') router.push('/auth/login')
    if (status === 'authenticated' && session?.user?.role !== 'ADMIN') router.push('/dashboard')
  }, [status, session, router])

  if (status === 'loading') return <div className="min-h-screen bg-[#0a0a14] flex items-center justify-center"><div className="w-10 h-10 rounded-full border-2 border-[#c9a84c] border-t-transparent animate-spin" /></div>

  const TABS = [
    { id: 'overview',    label: 'Overview',    icon: BarChart3 },
    { id: 'deposits',    label: 'Deposits',    icon: ArrowDownCircle },
    { id: 'withdrawals', label: 'Withdrawals', icon: ArrowUpCircle },
    { id: 'kyc',         label: 'KYC Review',  icon: FileCheck },
    { id: 'users',       label: 'Users',       icon: Users },
    { id: 'investments', label: 'Investments', icon: TrendingUp },
    { id: 'wallets',     label: 'Wallets',     icon: Wallet },
    { id: 'email',       label: 'Email',       icon: Mail },
    { id: 'roi',         label: 'ROI Engine',  icon: TrendingUp },
    { id: 'apx',         label: 'APX Redemptions', icon: Coins },
    { id: 'apxWithdrawals', label: 'APX Payouts', icon: ArrowUpCircle },
    { id: 'audit',         label: 'Audit Log',     icon: Receipt },
  ] as const

  return (
    <div className="min-h-screen bg-[#0a0a14] text-white">
      <div className="border-b border-[#1e1e35] bg-[#12121f] px-8 py-5 flex items-center justify-between flex-wrap gap-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-purple-500/20 border border-purple-500/30 flex items-center justify-center"><Shield size={18} className="text-purple-400" /></div>
          <div><div className="text-purple-400 text-xs font-semibold uppercase tracking-widest">Admin Panel</div><h1 className="text-xl font-black">APXFund Administration</h1></div>
        </div>
        <a href="/dashboard" className="text-sm text-gray-400 hover:text-white border border-[#1e1e35] px-4 py-2 rounded-xl hover:border-[#c9a84c]/40 transition-all">← Dashboard</a>
      </div>

      <div className="border-b border-[#1e1e35] bg-[#12121f] px-8 overflow-x-auto">
        <div className="flex gap-1 min-w-max">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button key={id} onClick={() => setActiveTab(id)}
              className={`flex items-center gap-2 px-5 py-4 text-sm font-medium border-b-2 transition-all whitespace-nowrap ${activeTab === id ? 'border-[#c9a84c] text-[#c9a84c]' : 'border-transparent text-gray-500 hover:text-gray-300'}`}>
              <Icon size={15} />{label}
            </button>
          ))}
        </div>
      </div>

      <div className="p-8">
        {activeTab === 'overview' && <OverviewTab />}
        {activeTab === 'deposits' && <DepositsTab />}
        {activeTab === 'withdrawals' && <WithdrawalsTab />}
        {activeTab === 'kyc' && <KycTab />}
        {activeTab === 'users' && <UsersTab />}
        {activeTab === 'roi' && <RoiTab />}
        {activeTab === 'investments' && <InvestmentsTab />}
        {activeTab === 'wallets' && <WalletsTab />}
        {activeTab === 'email' && <EmailTab />}
        {activeTab === 'apx' && <ApxRedemptionsTab />}
        {activeTab === 'apxWithdrawals' && <AdminApxWithdrawals />}
        {activeTab === 'audit' && <AdminAuditLog />}
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────
// Wallets Tab — admin manages deposit wallet addresses
// ─────────────────────────────────────────────────────────────────────
function WalletsTab() {
  const [wallets, setWallets] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editForm, setEditForm] = useState({ address: '', label: '', network: '', isActive: true })
  const [saving, setSaving] = useState(false)
  const [showAdd, setShowAdd] = useState(false)
  const [addForm, setAddForm] = useState({ currency: '', label: '', address: '', network: '' })
  const [adding, setAdding] = useState(false)

  const fetchWallets = async () => {
    setLoading(true)
    const res = await fetch('/api/admin/wallets')
    const data = await res.json()
    setWallets(data.wallets || [])
    setLoading(false)
  }

  useEffect(() => { fetchWallets() }, [])

  const startEdit = (w: any) => {
    setEditingId(w.id)
    setEditForm({ address: w.address, label: w.label, network: w.network, isActive: w.isActive })
  }

  const saveEdit = async () => {
    setSaving(true)
    const res = await fetch('/api/admin/wallets', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: editingId, ...editForm }),
    })
    const data = await res.json()
    if (res.ok) { toast.success(data.message); setEditingId(null); fetchWallets() }
    else toast.error(data.error)
    setSaving(false)
  }

  const addWallet = async () => {
    if (!addForm.currency || !addForm.label || !addForm.address) return toast.error('All fields required')
    setAdding(true)
    const res = await fetch('/api/admin/wallets', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(addForm),
    })
    const data = await res.json()
    if (res.ok) { toast.success(data.message); setShowAdd(false); setAddForm({ currency: '', label: '', address: '', network: '' }); fetchWallets() }
    else toast.error(data.error)
    setAdding(false)
  }

  const deleteWallet = async (id: string) => {
    if (!confirm('Delete this wallet address?')) return
    const res = await fetch('/api/admin/wallets', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    })
    if (res.ok) { toast.success('Wallet deleted'); fetchWallets() }
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-bold">Deposit Wallet Addresses</h3>
          <p className="text-gray-500 text-sm mt-0.5">These are the addresses shown to users on the deposit page. Changes apply instantly.</p>
        </div>
        <button onClick={() => setShowAdd(!showAdd)} className="btn-gold px-5 py-2.5 rounded-xl text-sm flex items-center gap-2">
          <PlusCircle size={14} /> Add Wallet
        </button>
      </div>

      {showAdd && (
        <div className="card-dark p-6 space-y-4 border-[#c9a84c]/20">
          <h4 className="font-semibold text-sm text-[#c9a84c]">Add New Wallet Address</h4>
          <div className="grid sm:grid-cols-2 gap-4">
            {[
              { key: 'currency', label: 'Currency Code (e.g. BTC)', placeholder: 'BTC' },
              { key: 'label', label: 'Display Label', placeholder: 'Bitcoin (BTC)' },
              { key: 'network', label: 'Network', placeholder: 'Bitcoin Mainnet' },
              { key: 'address', label: 'Wallet Address', placeholder: 'bc1q...' },
            ].map(({ key, label, placeholder }) => (
              <div key={key} className={key === 'address' ? 'sm:col-span-2' : ''}>
                <label className="block text-xs text-gray-400 mb-1.5">{label}</label>
                <input value={(addForm as any)[key]} onChange={e => setAddForm({ ...addForm, [key]: e.target.value })}
                  placeholder={placeholder}
                  className="w-full bg-[#0a0a14] border border-[#1e1e35] rounded-xl px-4 py-2.5 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-[#c9a84c]" />
              </div>
            ))}
          </div>
          <div className="flex gap-3">
            <button onClick={() => setShowAdd(false)} className="flex-1 py-2.5 rounded-xl border border-[#1e1e35] text-gray-400 text-sm">Cancel</button>
            <button onClick={addWallet} disabled={adding} className="flex-1 btn-gold py-2.5 rounded-xl text-sm flex items-center justify-center gap-2">
              {adding ? <Loader2 size={14} className="animate-spin" /> : <PlusCircle size={14} />} Add Wallet
            </button>
          </div>
        </div>
      )}

      <div className="card-dark overflow-hidden">
        {loading ? <div className="flex items-center justify-center h-40"><div className="w-8 h-8 rounded-full border-2 border-[#c9a84c] border-t-transparent animate-spin" /></div> :
          wallets.length === 0 ? <div className="text-center py-16 text-gray-600"><Wallet size={36} className="mx-auto mb-3 opacity-30" /><p>No wallets configured</p></div> : (
          <div className="divide-y divide-[#1e1e35]">
            {wallets.map(w => (
              <div key={w.id} className="p-5">
                {editingId === w.id ? (
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 mb-2">
                      <span className="text-sm font-bold text-[#c9a84c]">{w.currency}</span>
                      <span className="text-gray-500 text-xs">Editing</span>
                    </div>
                    {[
                      { key: 'label', label: 'Label', placeholder: 'Bitcoin (BTC)' },
                      { key: 'network', label: 'Network', placeholder: 'Bitcoin Mainnet' },
                      { key: 'address', label: 'Address', placeholder: 'bc1q...' },
                    ].map(({ key, label, placeholder }) => (
                      <div key={key}>
                        <label className="block text-xs text-gray-400 mb-1">{label}</label>
                        <input value={(editForm as any)[key]} onChange={e => setEditForm({ ...editForm, [key]: e.target.value })}
                          placeholder={placeholder}
                          className="w-full bg-[#0a0a14] border border-[#1e1e35] rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-[#c9a84c]" />
                      </div>
                    ))}
                    <div className="flex items-center justify-between">
                      <label className="flex items-center gap-2 text-sm text-gray-300 cursor-pointer">
                        <input type="checkbox" checked={editForm.isActive} onChange={e => setEditForm({ ...editForm, isActive: e.target.checked })}
                          className="w-4 h-4 accent-[#c9a84c]" />
                        Active (visible to users)
                      </label>
                      <div className="flex gap-2">
                        <button onClick={() => setEditingId(null)} className="px-4 py-2 rounded-xl border border-[#1e1e35] text-gray-400 text-sm">Cancel</button>
                        <button onClick={saveEdit} disabled={saving} className="btn-gold px-4 py-2 rounded-xl text-sm flex items-center gap-1.5">
                          {saving ? <Loader2 size={12} className="animate-spin" /> : <Save size={12} />} Save
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-bold text-[#c9a84c]">{w.currency}</span>
                        <span className="text-gray-300 text-sm">{w.label}</span>
                        <span className="text-xs px-2 py-0.5 rounded-full bg-blue-400/10 text-blue-400">{w.network}</span>
                        {!w.isActive && <span className="text-xs px-2 py-0.5 rounded-full bg-red-400/10 text-red-400">Inactive</span>}
                      </div>
                      <code className="text-xs text-gray-400 font-mono break-all">{w.address}</code>
                    </div>
                    <div className="flex gap-2 flex-shrink-0">
                      <button onClick={() => startEdit(w)}
                        className="flex items-center gap-1 text-xs bg-[#c9a84c]/10 text-[#c9a84c] border border-[#c9a84c]/30 px-3 py-1.5 rounded-lg hover:bg-[#c9a84c]/20">
                        <Edit2 size={11} /> Edit
                      </button>
                      <button onClick={() => deleteWallet(w.id)}
                        className="flex items-center gap-1 text-xs bg-red-400/10 text-red-400 border border-red-400/20 px-3 py-1.5 rounded-lg hover:bg-red-400/20">
                        <XCircle size={11} /> Delete
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────
// Email Tab — rich email composer with open tracking
// ─────────────────────────────────────────────────────────────────────

const EMAIL_TEMPLATES = [
  {
    name: 'Welcome',
    subject: 'Welcome to APXFund — Your Account is Ready',
    body: `<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;background:#0a0a14;color:#ffffff;padding:40px;border-radius:12px;">
  <div style="text-align:center;margin-bottom:32px;">
    <h1 style="color:#c9a84c;font-size:28px;margin:0;">APX<span style="color:#ffffff;">Fund</span></h1>
  </div>
  <h2 style="color:#c9a84c;">Welcome aboard! 🎉</h2>
  <p>Your APXFund account is now active. You can start investing immediately.</p>
  <p>Complete your KYC verification to unlock full platform access and higher investment limits.</p>
  <div style="text-align:center;margin:32px 0;">
    <a href="https://apxfund.xyz/dashboard" style="background:linear-gradient(135deg,#c9a84c,#e8cc7a);color:#0a0a14;text-decoration:none;padding:14px 32px;border-radius:8px;font-weight:bold;">Go to Dashboard</a>
  </div>
  <p style="color:#666;font-size:12px;">APXFund | support@apxfund.xyz</p>
</div>`,
  },
  {
    name: 'Deposit Confirmed',
    subject: 'Your Deposit Has Been Confirmed — APXFund',
    body: `<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;background:#0a0a14;color:#ffffff;padding:40px;border-radius:12px;">
  <h1 style="color:#c9a84c;">APX<span style="color:#ffffff;">Fund</span></h1>
  <h2>✅ Deposit Confirmed</h2>
  <p>Your deposit has been verified and your balance has been credited.</p>
  <p>You can now invest in any available plan that matches your balance.</p>
  <div style="text-align:center;margin:32px 0;">
    <a href="https://apxfund.xyz/dashboard/plans" style="background:linear-gradient(135deg,#c9a84c,#e8cc7a);color:#0a0a14;text-decoration:none;padding:14px 32px;border-radius:8px;font-weight:bold;">View Investment Plans</a>
  </div>
  <p style="color:#666;font-size:12px;">APXFund | support@apxfund.xyz</p>
</div>`,
  },
  {
    name: 'KYC Approved',
    subject: 'Your Identity Has Been Verified — APXFund',
    body: `<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;background:#0a0a14;color:#ffffff;padding:40px;border-radius:12px;">
  <h1 style="color:#c9a84c;">APX<span style="color:#ffffff;">Fund</span></h1>
  <h2>✅ KYC Verification Approved</h2>
  <p>Your identity verification has been completed successfully.</p>
  <p>You now have full access to all APXFund investment plans and features.</p>
  <div style="text-align:center;margin:32px 0;">
    <a href="https://apxfund.xyz/dashboard" style="background:linear-gradient(135deg,#c9a84c,#e8cc7a);color:#0a0a14;text-decoration:none;padding:14px 32px;border-radius:8px;font-weight:bold;">Explore Plans</a>
  </div>
  <p style="color:#666;font-size:12px;">APXFund | support@apxfund.xyz</p>
</div>`,
  },
  {
    name: 'KYC Rejected',
    subject: 'Action Required: KYC Verification Update — APXFund',
    body: `<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;background:#0a0a14;color:#ffffff;padding:40px;border-radius:12px;">
  <h1 style="color:#c9a84c;">APX<span style="color:#ffffff;">Fund</span></h1>
  <h2>⚠️ KYC Verification — Action Required</h2>
  <p>We were unable to verify your identity with the documents submitted.</p>
  <p>Please re-submit with clearer images ensuring all document details are fully visible.</p>
  <div style="text-align:center;margin:32px 0;">
    <a href="https://apxfund.xyz/dashboard/kyc" style="background:linear-gradient(135deg,#c9a84c,#e8cc7a);color:#0a0a14;text-decoration:none;padding:14px 32px;border-radius:8px;font-weight:bold;">Resubmit Documents</a>
  </div>
  <p style="color:#666;font-size:12px;">APXFund | support@apxfund.xyz</p>
</div>`,
  },
  {
    name: 'Plan Upgrade Nudge',
    subject: "Don't Miss Out — Upgrade Your Plan and Earn More This Cycle",
    body: `<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;background:#0a0a14;color:#ffffff;padding:40px;border-radius:12px;">
  <div style="text-align:center;margin-bottom:32px;">
    <h1 style="color:#c9a84c;font-size:28px;margin:0;">APX<span style="color:#ffffff;">Fund</span></h1>
  </div>
  <h2 style="color:#c9a84c;">You&apos;re Leaving Money on the Table 💰</h2>
  <p>Your current plan is performing well — but there&apos;s a significantly better option waiting for you.</p>
  <div style="background:#0d1f0d;border:2px solid #34d399;border-radius:12px;padding:20px;text-align:center;margin:24px 0;">
    <div style="font-size:12px;color:#34d399;text-transform:uppercase;letter-spacing:2px;margin-bottom:8px">Upgrade Available</div>
    <div style="font-size:36px;font-weight:900;color:#34d399;">Growth Fund</div>
    <div style="font-size:20px;color:#ffffff;margin-top:4px;">12% Total Return · 14 Days</div>
  </div>
  <p>The difference between staying in your current plan and upgrading is not just percentage points — on larger capital it compounds into significantly higher payouts every single cycle.</p>
  <div style="text-align:center;margin:32px 0;">
    <a href="https://apxfund.xyz/dashboard/plans" style="background:linear-gradient(135deg,#c9a84c,#e8cc7a);color:#0a0a14;text-decoration:none;padding:14px 32px;border-radius:8px;font-weight:bold;">Upgrade My Plan Now</a>
  </div>
  <p style="color:#666;font-size:12px;">APXFund | support@apxfund.xyz</p>
</div>`,
  },
  {
    name: 'Withdrawal Processed',
    subject: 'Your Withdrawal Has Been Processed — APXFund',
    body: `<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;background:#0a0a14;color:#ffffff;padding:40px;border-radius:12px;">
  <h1 style="color:#c9a84c;">APX<span style="color:#ffffff;">Fund</span></h1>
  <h2>💸 Withdrawal Processed</h2>
  <p>Your withdrawal request has been approved and the funds have been sent to your wallet.</p>
  <p>Please allow 1–3 network confirmations for the transfer to fully reflect in your wallet.</p>
  <div style="text-align:center;margin:32px 0;">
    <a href="https://apxfund.xyz/dashboard/transactions" style="background:linear-gradient(135deg,#c9a84c,#e8cc7a);color:#0a0a14;text-decoration:none;padding:14px 32px;border-radius:8px;font-weight:bold;">View Transactions</a>
  </div>
  <p style="color:#666;font-size:12px;">APXFund | support@apxfund.xyz</p>
</div>`,
  },
  {
    name: 'Kontoübersicht – Jörg Schneider',
    subject: 'Ihre APXFund-Kontoübersicht – 12. November 2026',
    body: `<!doctype html>
<html lang="de">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="dark">
  <meta name="supported-color-schemes" content="dark">
  <title>APXFund – Vertrauliche Kontoübersicht</title>
</head>
<body style="margin:0;padding:0;background-color:#070711;font-family:Arial,Helvetica,sans-serif;color:#ffffff;">
  <div style="display:none;font-size:1px;color:#070711;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;">
    Vertrauliche APXFund-Kontoübersicht für Jörg Schneider – Stand: 12. November 2026.
  </div>
  <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="background-color:#070711;border-collapse:collapse;">
    <tr><td align="center" style="padding:28px 12px;">
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="680" style="width:100%;max-width:680px;border-collapse:separate;background-color:#0d0d19;border:1px solid #292638;border-radius:14px;overflow:hidden;">
        <tr><td align="center" style="padding:32px 24px 24px;border-bottom:1px solid #292638;">
          <div style="font-size:28px;line-height:34px;font-weight:700;letter-spacing:1px;color:#c9a84c;">APX<span style="color:#ffffff;">Fund</span></div>
          <div style="margin-top:9px;color:#c9a84c;font-size:11px;letter-spacing:2px;text-transform:uppercase;">Vertrauliche Kontoübersicht</div>
          <div style="margin-top:12px;color:#b9b7c4;font-size:13px;">Erstellt für Jörg Schneider · Stand: 12. November 2026</div>
        </td></tr>
        <tr><td style="padding:26px 24px 8px;">
          <h1 style="margin:0 0 12px;color:#c9a84c;font-size:22px;line-height:29px;">Ihre APXFund-Kontoübersicht</h1>
          <p style="margin:0 0 18px;color:#d8d6df;font-size:14px;line-height:22px;">Diese vertrauliche Übersicht fasst die zum Erstellungszeitpunkt im APXFund-Kontobuch erfasste Kontoposition, das Investmentportfolio, die APX-Belohnungen und die Transaktionshistorie zusammen.</p>
          <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="border-collapse:collapse;background:#141421;border:1px solid #302d40;">
            <tr>
              <td style="padding:12px;border-bottom:1px solid #302d40;color:#a9a6b5;font-size:12px;">Kontoinhaber</td>
              <td style="padding:12px;border-bottom:1px solid #302d40;color:#ffffff;font-size:13px;font-weight:bold;">Jörg Schneider</td>
            </tr>
            <tr>
              <td style="padding:12px;border-bottom:1px solid #302d40;color:#a9a6b5;font-size:12px;">Registrierte E-Mail</td>
              <td style="padding:12px;border-bottom:1px solid #302d40;color:#ffffff;font-size:13px;word-break:break-word;">joerg_schneider@mnet-online.de</td>
            </tr>
            <tr>
              <td style="padding:12px;border-bottom:1px solid #302d40;color:#a9a6b5;font-size:12px;">Konto eröffnet</td>
              <td style="padding:12px;border-bottom:1px solid #302d40;color:#ffffff;font-size:13px;">15.08.2026</td>
            </tr>
            <tr>
              <td style="padding:12px;color:#a9a6b5;font-size:12px;">Kontostatus</td>
              <td style="padding:12px;color:#7bd9a5;font-size:13px;font-weight:bold;">Aktiv</td>
            </tr>
          </table>
        </td></tr>

        <tr><td style="padding:22px 24px 4px;">
          <h2 style="margin:0 0 13px;color:#c9a84c;font-size:17px;">1. Finanzielle Position</h2>
          <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="border-collapse:collapse;font-size:12px;line-height:18px;">
            <tr style="background:#242133;color:#c9a84c;"><th align="left" style="padding:10px 8px;">Kontoposition</th><th align="right" style="padding:10px 8px;">Aktueller Betrag</th></tr>
            <tr><td style="padding:10px 8px;border-bottom:1px solid #292638;color:#d8d6df;">Verfügbares USD-Guthaben</td><td align="right" style="padding:10px 8px;border-bottom:1px solid #292638;color:#fff;">71.290,00 $</td></tr>
            <tr><td style="padding:10px 8px;border-bottom:1px solid #292638;color:#d8d6df;">Gesamteinzahlungen</td><td align="right" style="padding:10px 8px;border-bottom:1px solid #292638;color:#fff;">1.290,00 $</td></tr>
            <tr><td style="padding:10px 8px;border-bottom:1px solid #292638;color:#d8d6df;">Gesamtgewinn</td><td align="right" style="padding:10px 8px;border-bottom:1px solid #292638;color:#fff;">20.459,99 $</td></tr>
            <tr><td style="padding:10px 8px;border-bottom:1px solid #292638;color:#d8d6df;">Gesamtauszahlungen</td><td align="right" style="padding:10px 8px;border-bottom:1px solid #292638;color:#fff;">0,00 $</td></tr>
            <tr><td style="padding:10px 8px;border-bottom:1px solid #292638;color:#d8d6df;">APX-Belohnungsguthaben</td><td align="right" style="padding:10px 8px;border-bottom:1px solid #292638;color:#fff;">53.352.765,28 AP.</td></tr>
            <tr><td style="padding:10px 8px;border-bottom:1px solid #292638;color:#d8d6df;">Aktueller APX-Plattformwert</td><td align="right" style="padding:10px 8px;border-bottom:1px solid #292638;color:#fff;">38.413,99 $</td></tr>
            <tr style="background:#242133;"><td style="padding:12px 8px;color:#c9a84c;font-weight:bold;">Zusammengefasster Kontowert</td><td align="right" style="padding:12px 8px;color:#c9a84c;font-weight:bold;">109.703,99 $</td></tr>
          </table>
          <p style="margin:10px 0 0;color:#aaa7b5;font-size:11px;line-height:17px;">Erläuterung: Verfügbares Guthaben im APXFund-Konto; kumulierte Einzahlungen und Gewinne; erfasste USD-Auszahlungen; verfügbare APX im APXFund-Belohnungskonto. Der APX-Plattformwert wird mit 0,00072 $ pro APX berechnet. Der zusammengefasste Kontowert entspricht USD-Guthaben plus aktuellem APX-Plattformwert.</p>
          <p style="margin:10px 0 0;padding:12px;background:#171624;border-left:3px solid #c9a84c;color:#c5c2ce;font-size:11px;line-height:17px;">Das APX-Guthaben wird im APXFund-Belohnungskonto geführt. Der aktuelle angezeigte Wert wird mit dem Plattformkurs von 0,00072 $ pro APX berechnet. Dieser Wert ist keine Aussage über einen externen Marktpreis.</p>
        </td></tr>

        <tr><td style="padding:22px 24px 4px;">
          <h2 style="margin:0 0 13px;color:#c9a84c;font-size:17px;">2. Investmentportfolio</h2>
          <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="border-collapse:collapse;font-size:11px;line-height:16px;">
            <tr style="background:#242133;color:#c9a84c;"><th align="left" style="padding:8px 5px;">Plan / Kapital</th><th align="left" style="padding:8px 5px;">Rendite</th><th align="left" style="padding:8px 5px;">Zeitraum</th><th align="left" style="padding:8px 5px;">Status</th><th align="right" style="padding:8px 5px;">Erwarteter Gewinn</th></tr>
            <tr><td style="padding:9px 5px;border-bottom:1px solid #292638;color:#ddd;">Apex Fund<br>30.000,00 $</td><td style="padding:9px 5px;border-bottom:1px solid #292638;">22%</td><td style="padding:9px 5px;border-bottom:1px solid #292638;">25.10.–24.11.2026</td><td style="padding:9px 5px;border-bottom:1px solid #292638;color:#f0a0a0;">STORNIERT</td><td align="right" style="padding:9px 5px;border-bottom:1px solid #292638;">6.600,00 $</td></tr>
            <tr><td style="padding:9px 5px;border-bottom:1px solid #292638;color:#ddd;">Apex Fund<br>69.995,00 $</td><td style="padding:9px 5px;border-bottom:1px solid #292638;">22%</td><td style="padding:9px 5px;border-bottom:1px solid #292638;">25.10.–24.11.2026</td><td style="padding:9px 5px;border-bottom:1px solid #292638;color:#f0a0a0;">STORNIERT</td><td align="right" style="padding:9px 5px;border-bottom:1px solid #292638;">15.398,90 $</td></tr>
            <tr><td style="padding:9px 5px;border-bottom:1px solid #292638;color:#ddd;">Apex Fund<br>30.000,00 $</td><td style="padding:9px 5px;border-bottom:1px solid #292638;">22%</td><td style="padding:9px 5px;border-bottom:1px solid #292638;">26.10.–25.11.2026</td><td style="padding:9px 5px;border-bottom:1px solid #292638;color:#7bd9a5;">AKTIV</td><td align="right" style="padding:9px 5px;border-bottom:1px solid #292638;">6.600,00 $</td></tr>
            <tr><td style="padding:9px 5px;border-bottom:1px solid #292638;color:#ddd;">Apex Fund<br>70.000,00 $</td><td style="padding:9px 5px;border-bottom:1px solid #292638;">22%</td><td style="padding:9px 5px;border-bottom:1px solid #292638;">26.10.–25.11.2026</td><td style="padding:9px 5px;border-bottom:1px solid #292638;color:#9db9f8;">ABGESCHLOSSEN</td><td align="right" style="padding:9px 5px;border-bottom:1px solid #292638;">15.400,00 $</td></tr>
          </table>
          <p style="margin:10px 0 0;color:#c5c2ce;font-size:12px;line-height:18px;">Portfolioübersicht: 1 aktives Investment, 1 abgeschlossenes Investment und 2 stornierte Investments. Aktuell gebundenes Kapital: <strong style="color:#fff;">30.000,00 $</strong>.</p>
        </td></tr>

        <tr><td style="padding:22px 24px 4px;">
          <h2 style="margin:0 0 13px;color:#c9a84c;font-size:17px;">3. APX-Belohnungen</h2>
          <p style="margin:0 0 10px;color:#d0ced8;font-size:12px;line-height:19px;">APX-Belohnungen werden im APXFund-Konto gutgeschrieben. Bei Fälligkeit wird die Rendite nach den Plattformregeln in APX gutgeschrieben, während das USD-Kapital dem USD-Guthaben zugeordnet wird. Durch die Gutschrift selbst wird keine automatische Überweisung auf eine externe Blockchain-Wallet ausgelöst.</p>
          <p style="margin:0 0 10px;color:#d0ced8;font-size:12px;line-height:19px;">Ältere Transaktionen können mit dem früheren Kurs von 0,0008 $ pro APX berechnet worden sein. Diese historischen Einträge bleiben unverändert erhalten. Die aktuelle manuelle Gutschrift und der aktuelle Dashboard-Wert verwenden den Plattformkurs von 0,00072 $ pro APX.</p>
          <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="border-collapse:collapse;font-size:12px;line-height:17px;">
            <tr style="background:#242133;color:#c9a84c;"><th align="left" style="padding:9px 7px;">APX-Position</th><th align="right" style="padding:9px 7px;">Menge</th><th align="right" style="padding:9px 7px;">USD-Wert bei 0,00072 $/APX</th></tr>
            <tr><td style="padding:9px 7px;border-bottom:1px solid #292638;">APX-Belohnungsguthaben</td><td align="right" style="padding:9px 7px;border-bottom:1px solid #292638;">53.352.765,28 AP.</td><td align="right" style="padding:9px 7px;border-bottom:1px solid #292638;">38.413,99 $</td></tr>
            <tr><td style="padding:9px 7px;border-bottom:1px solid #292638;">Letzte manuelle APX-Gutschrift</td><td align="right" style="padding:9px 7px;border-bottom:1px solid #292638;">27.777.777,78 AP.</td><td align="right" style="padding:9px 7px;border-bottom:1px solid #292638;">20.000,00 $</td></tr>
            <tr><td style="padding:9px 7px;">Mindestbetrag für Auszahlung</td><td align="right" style="padding:9px 7px;">1.388.889 AP.</td><td align="right" style="padding:9px 7px;">1.000,00 $</td></tr>
          </table>
        </td></tr>

        <tr><td style="padding:22px 24px 4px;">
          <h2 style="margin:0 0 8px;color:#c9a84c;font-size:17px;">4. Vollständige Investment- und Transaktionsübersicht</h2>
          <p style="margin:0 0 12px;color:#c5c2ce;font-size:11px;line-height:17px;">Das Konto enthält 36 erfasste Transaktionen. Die folgende Übersicht enthält die vollständige zum Erstellungszeitpunkt verfügbare Transaktionshistorie.</p>
          <table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="border-collapse:collapse;font-size:10px;line-height:14px;">
            <tr style="background:#242133;color:#c9a84c;"><th align="left" style="padding:7px 4px;">Datum</th><th align="left" style="padding:7px 4px;">Art / Status</th><th align="right" style="padding:7px 4px;">Betrag</th><th align="left" style="padding:7px 4px;">Beschreibung</th></tr>
            <tr><td style="padding:7px 4px;border-bottom:1px solid #292638;">09.10.2026</td><td style="padding:7px 4px;border-bottom:1px solid #292638;">EINZAHLUNG<br>ABGELEHNT</td><td align="right" style="padding:7px 4px;border-bottom:1px solid #292638;">100,00 $</td><td style="padding:7px 4px;border-bottom:1px solid #292638;">Einzahlung über ETH</td></tr>
            <tr><td style="padding:7px 4px;border-bottom:1px solid #292638;">21.10.2026</td><td style="padding:7px 4px;border-bottom:1px solid #292638;">EINZAHLUNG<br>ABGESCHLOSSEN</td><td align="right" style="padding:7px 4px;border-bottom:1px solid #292638;">300,00 $</td><td style="padding:7px 4px;border-bottom:1px solid #292638;">Interne Überweisung — Absender: Ihr Upline</td></tr>
            <tr><td style="padding:7px 4px;border-bottom:1px solid #292638;">21.10.2026</td><td style="padding:7px 4px;border-bottom:1px solid #292638;">EINZAHLUNG<br>GENEHMIGT</td><td align="right" style="padding:7px 4px;border-bottom:1px solid #292638;">200,00 $</td><td style="padding:7px 4px;border-bottom:1px solid #292638;">Einzahlung über ETH</td></tr>
            <tr><td style="padding:7px 4px;border-bottom:1px solid #292638;">23.10.2026</td><td style="padding:7px 4px;border-bottom:1px solid #292638;">EINZAHLUNG<br>ABGESCHLOSSEN</td><td align="right" style="padding:7px 4px;border-bottom:1px solid #292638;">200,00 $</td><td style="padding:7px 4px;border-bottom:1px solid #292638;">Einzahlung vom Upline-Konto über eine interne Überweisung</td></tr>
            <tr><td style="padding:7px 4px;border-bottom:1px solid #292638;">23.10.2026</td><td style="padding:7px 4px;border-bottom:1px solid #292638;">EINZAHLUNG<br>GENEHMIGT</td><td align="right" style="padding:7px 4px;border-bottom:1px solid #292638;">305,00 $</td><td style="padding:7px 4px;border-bottom:1px solid #292638;">Einzahlung über ETH</td></tr>
            <tr><td style="padding:7px 4px;border-bottom:1px solid #292638;">25.10.2026</td><td style="padding:7px 4px;border-bottom:1px solid #292638;">EINZAHLUNG<br>GENEHMIGT</td><td align="right" style="padding:7px 4px;border-bottom:1px solid #292638;">30.000,00 $</td><td style="padding:7px 4px;border-bottom:1px solid #292638;">Investment erworben — Apex Fund</td></tr>
            <tr><td style="padding:7px 4px;border-bottom:1px solid #292638;">25.10.2026</td><td style="padding:7px 4px;border-bottom:1px solid #292638;">EINZAHLUNG<br>GENEHMIGT</td><td align="right" style="padding:7px 4px;border-bottom:1px solid #292638;">69.995,00 $</td><td style="padding:7px 4px;border-bottom:1px solid #292638;">Investment erworben — Apex Fund</td></tr>
            <tr><td style="padding:7px 4px;border-bottom:1px solid #292638;">26.10.2026</td><td style="padding:7px 4px;border-bottom:1px solid #292638;">EINZAHLUNG<br>GENEHMIGT</td><td align="right" style="padding:7px 4px;border-bottom:1px solid #292638;">285,00 $</td><td style="padding:7px 4px;border-bottom:1px solid #292638;">Einzahlung über BTC</td></tr>
            <tr><td style="padding:7px 4px;border-bottom:1px solid #292638;">26.10.2026</td><td style="padding:7px 4px;border-bottom:1px solid #292638;">APX-BELOHNUNG<br>GENEHMIGT</td><td align="right" style="padding:7px 4px;border-bottom:1px solid #292638;">275.000,00 AP.</td><td style="padding:7px 4px;border-bottom:1px solid #292638;">Tägliche Rendite aus dem Apex Fund — Tag 2 von 30: $220.00 …</td></tr>
            <tr><td style="padding:7px 4px;border-bottom:1px solid #292638;">26.10.2026</td><td style="padding:7px 4px;border-bottom:1px solid #292638;">ANPASSUNG<br>GENEHMIGT</td><td align="right" style="padding:7px 4px;border-bottom:1px solid #292638;">30.000,00 $</td><td style="padding:7px 4px;border-bottom:1px solid #292638;">Investment vom Administrator storniert — Kapital zurückerst…</td></tr>
            <tr><td style="padding:7px 4px;border-bottom:1px solid #292638;">26.10.2026</td><td style="padding:7px 4px;border-bottom:1px solid #292638;">ANPASSUNG<br>GENEHMIGT</td><td align="right" style="padding:7px 4px;border-bottom:1px solid #292638;">69.995,00 $</td><td style="padding:7px 4px;border-bottom:1px solid #292638;">Investment vom Administrator storniert — Kapital zurückerst…</td></tr>
            <tr><td style="padding:7px 4px;border-bottom:1px solid #292638;">26.10.2026</td><td style="padding:7px 4px;border-bottom:1px solid #292638;">AUSZAHLUNG<br>GENEHMIGT</td><td align="right" style="padding:7px 4px;border-bottom:1px solid #292638;">100.000,00 $</td><td style="padding:7px 4px;border-bottom:1px solid #292638;">Administrator-Belastung</td></tr>
            <tr><td style="padding:7px 4px;border-bottom:1px solid #292638;">26.10.2026</td><td style="padding:7px 4px;border-bottom:1px solid #292638;">ANPASSUNG<br>GENEHMIGT</td><td align="right" style="padding:7px 4px;border-bottom:1px solid #292638;">100.000,00 $</td><td style="padding:7px 4px;border-bottom:1px solid #292638;">Ausgleichende Rückbuchung der Administrator-Belastung cmvpj…</td></tr>
            <tr><td style="padding:7px 4px;border-bottom:1px solid #292638;">26.10.2026</td><td style="padding:7px 4px;border-bottom:1px solid #292638;">EINZAHLUNG<br>GENEHMIGT</td><td align="right" style="padding:7px 4px;border-bottom:1px solid #292638;">30.000,00 $</td><td style="padding:7px 4px;border-bottom:1px solid #292638;">Investment erworben — Apex Fund</td></tr>
            <tr><td style="padding:7px 4px;border-bottom:1px solid #292638;">26.10.2026</td><td style="padding:7px 4px;border-bottom:1px solid #292638;">EINZAHLUNG<br>GENEHMIGT</td><td align="right" style="padding:7px 4px;border-bottom:1px solid #292638;">70.000,00 $</td><td style="padding:7px 4px;border-bottom:1px solid #292638;">Investment erworben — Apex Fund</td></tr>
            <tr><td style="padding:7px 4px;border-bottom:1px solid #292638;">27.10.2026</td><td style="padding:7px 4px;border-bottom:1px solid #292638;">APX-BELOHNUNG<br>GENEHMIGT</td><td align="right" style="padding:7px 4px;border-bottom:1px solid #292638;">275.000,00 AP.</td><td style="padding:7px 4px;border-bottom:1px solid #292638;">Tägliche Rendite aus dem Apex Fund — Tag 1 von 30: $220.00 …</td></tr>
            <tr><td style="padding:7px 4px;border-bottom:1px solid #292638;">27.10.2026</td><td style="padding:7px 4px;border-bottom:1px solid #292638;">APX-BELOHNUNG<br>GENEHMIGT</td><td align="right" style="padding:7px 4px;border-bottom:1px solid #292638;">641.662,50 AP.</td><td style="padding:7px 4px;border-bottom:1px solid #292638;">Tägliche Rendite aus dem Apex Fund — Tag 1 von 30: $513.33 …</td></tr>
            <tr><td style="padding:7px 4px;border-bottom:1px solid #292638;">28.10.2026</td><td style="padding:7px 4px;border-bottom:1px solid #292638;">APX-BELOHNUNG<br>GENEHMIGT</td><td align="right" style="padding:7px 4px;border-bottom:1px solid #292638;">275.000,00 AP.</td><td style="padding:7px 4px;border-bottom:1px solid #292638;">Tägliche Rendite aus dem Apex Fund — Tag 2 von 30: $220.00 …</td></tr>
            <tr><td style="padding:7px 4px;border-bottom:1px solid #292638;">28.10.2026</td><td style="padding:7px 4px;border-bottom:1px solid #292638;">APX-BELOHNUNG<br>GENEHMIGT</td><td align="right" style="padding:7px 4px;border-bottom:1px solid #292638;">641.662,50 AP.</td><td style="padding:7px 4px;border-bottom:1px solid #292638;">Tägliche Rendite aus dem Apex Fund — Tag 2 von 30: $513.33 …</td></tr>
            <tr><td style="padding:7px 4px;border-bottom:1px solid #292638;">29.10.2026</td><td style="padding:7px 4px;border-bottom:1px solid #292638;">APX-BELOHNUNG<br>GENEHMIGT</td><td align="right" style="padding:7px 4px;border-bottom:1px solid #292638;">275.000,00 AP.</td><td style="padding:7px 4px;border-bottom:1px solid #292638;">Tägliche Rendite aus dem Apex Fund — Tag 3 von 30: $220.00 …</td></tr>
            <tr><td style="padding:7px 4px;border-bottom:1px solid #292638;">29.10.2026</td><td style="padding:7px 4px;border-bottom:1px solid #292638;">APX-BELOHNUNG<br>GENEHMIGT</td><td align="right" style="padding:7px 4px;border-bottom:1px solid #292638;">641.662,50 AP.</td><td style="padding:7px 4px;border-bottom:1px solid #292638;">Tägliche Rendite aus dem Apex Fund — Tag 3 von 30: $513.33 …</td></tr>
            <tr><td style="padding:7px 4px;border-bottom:1px solid #292638;">30.10.2026</td><td style="padding:7px 4px;border-bottom:1px solid #292638;">APX-BELOHNUNG<br>GENEHMIGT</td><td align="right" style="padding:7px 4px;border-bottom:1px solid #292638;">275.000,00 AP.</td><td style="padding:7px 4px;border-bottom:1px solid #292638;">Tägliche Rendite aus dem Apex Fund — Tag 4 von 30: $220.00 …</td></tr>
            <tr><td style="padding:7px 4px;border-bottom:1px solid #292638;">31.10.2026</td><td style="padding:7px 4px;border-bottom:1px solid #292638;">APX-BELOHNUNG<br>GENEHMIGT</td><td align="right" style="padding:7px 4px;border-bottom:1px solid #292638;">275.000,00 AP.</td><td style="padding:7px 4px;border-bottom:1px solid #292638;">Tägliche Rendite aus dem Apex Fund — Tag 5 von 30: $220.00 …</td></tr>
            <tr><td style="padding:7px 4px;border-bottom:1px solid #292638;">01.11.2026</td><td style="padding:7px 4px;border-bottom:1px solid #292638;">APX-BELOHNUNG<br>GENEHMIGT</td><td align="right" style="padding:7px 4px;border-bottom:1px solid #292638;">275.000,00 AP.</td><td style="padding:7px 4px;border-bottom:1px solid #292638;">Tägliche Rendite aus dem Apex Fund — Tag 6 von 30: $220.00 …</td></tr>
            <tr><td style="padding:7px 4px;border-bottom:1px solid #292638;">02.11.2026</td><td style="padding:7px 4px;border-bottom:1px solid #292638;">APX-BELOHNUNG<br>GENEHMIGT</td><td align="right" style="padding:7px 4px;border-bottom:1px solid #292638;">275.000,00 AP.</td><td style="padding:7px 4px;border-bottom:1px solid #292638;">Tägliche Rendite aus dem Apex Fund — Tag 7 von 30: $220.00 …</td></tr>
            <tr><td style="padding:7px 4px;border-bottom:1px solid #292638;">03.11.2026</td><td style="padding:7px 4px;border-bottom:1px solid #292638;">APX-BELOHNUNG<br>GENEHMIGT</td><td align="right" style="padding:7px 4px;border-bottom:1px solid #292638;">275.000,00 AP.</td><td style="padding:7px 4px;border-bottom:1px solid #292638;">Tägliche Rendite aus dem Apex Fund — Tag 8 von 30: $220.00 …</td></tr>
            <tr><td style="padding:7px 4px;border-bottom:1px solid #292638;">04.11.2026</td><td style="padding:7px 4px;border-bottom:1px solid #292638;">APX-BELOHNUNG<br>GENEHMIGT</td><td align="right" style="padding:7px 4px;border-bottom:1px solid #292638;">275.000,00 AP.</td><td style="padding:7px 4px;border-bottom:1px solid #292638;">Tägliche Rendite aus dem Apex Fund — Tag 9 von 30: $220.00 …</td></tr>
            <tr><td style="padding:7px 4px;border-bottom:1px solid #292638;">05.11.2026</td><td style="padding:7px 4px;border-bottom:1px solid #292638;">APX-BELOHNUNG<br>GENEHMIGT</td><td align="right" style="padding:7px 4px;border-bottom:1px solid #292638;">275.000,00 AP.</td><td style="padding:7px 4px;border-bottom:1px solid #292638;">Tägliche Rendite aus dem Apex Fund — Tag 10 von 30: $220.00…</td></tr>
            <tr><td style="padding:7px 4px;border-bottom:1px solid #292638;">06.11.2026</td><td style="padding:7px 4px;border-bottom:1px solid #292638;">APX-BELOHNUNG<br>GENEHMIGT</td><td align="right" style="padding:7px 4px;border-bottom:1px solid #292638;">275.000,00 AP.</td><td style="padding:7px 4px;border-bottom:1px solid #292638;">Tägliche Rendite aus dem Apex Fund — Tag 11 von 30: $220.00…</td></tr>
            <tr><td style="padding:7px 4px;border-bottom:1px solid #292638;">07.11.2026</td><td style="padding:7px 4px;border-bottom:1px solid #292638;">APX-BELOHNUNG<br>GENEHMIGT</td><td align="right" style="padding:7px 4px;border-bottom:1px solid #292638;">275.000,00 AP.</td><td style="padding:7px 4px;border-bottom:1px solid #292638;">Tägliche Rendite aus dem Apex Fund — Tag 12 von 30: $220.00…</td></tr>
            <tr><td style="padding:7px 4px;border-bottom:1px solid #292638;">08.11.2026</td><td style="padding:7px 4px;border-bottom:1px solid #292638;">APX-BELOHNUNG<br>GENEHMIGT</td><td align="right" style="padding:7px 4px;border-bottom:1px solid #292638;">275.000,00 AP.</td><td style="padding:7px 4px;border-bottom:1px solid #292638;">Tägliche Rendite aus dem Apex Fund — Tag 13 von 30: $220.00…</td></tr>
            <tr><td style="padding:7px 4px;border-bottom:1px solid #292638;">09.11.2026</td><td style="padding:7px 4px;border-bottom:1px solid #292638;">APX-BELOHNUNG<br>GENEHMIGT</td><td align="right" style="padding:7px 4px;border-bottom:1px solid #292638;">275.000,00 AP.</td><td style="padding:7px 4px;border-bottom:1px solid #292638;">Tägliche Rendite aus dem Apex Fund — Tag 14 von 30: $220.00…</td></tr>
            <tr><td style="padding:7px 4px;border-bottom:1px solid #292638;">10.11.2026</td><td style="padding:7px 4px;border-bottom:1px solid #292638;">APX-BELOHNUNG<br>GENEHMIGT</td><td align="right" style="padding:7px 4px;border-bottom:1px solid #292638;">275.000,00 AP.</td><td style="padding:7px 4px;border-bottom:1px solid #292638;">Tägliche Rendite aus dem Apex Fund — Tag 15 von 30: $220.00…</td></tr>
            <tr><td style="padding:7px 4px;border-bottom:1px solid #292638;">10.11.2026</td><td style="padding:7px 4px;border-bottom:1px solid #292638;">GEWINN<br>GENEHMIGT</td><td align="right" style="padding:7px 4px;border-bottom:1px solid #292638;">70.000,00 $</td><td style="padding:7px 4px;border-bottom:1px solid #292638;">Kapital zurückerstattet — Investment vom Administrator manu…</td></tr>
            <tr><td style="padding:7px 4px;border-bottom:1px solid #292638;">10.11.2026</td><td style="padding:7px 4px;border-bottom:1px solid #292638;">APX-BELOHNUNG<br>GENEHMIGT</td><td align="right" style="padding:7px 4px;border-bottom:1px solid #292638;">19.250.000,00 AP.</td><td style="padding:7px 4px;border-bottom:1px solid #292638;">Rendite aus dem manuellen Abschluss durch den Administrator…</td></tr>
            <tr><td style="padding:7px 4px;border-bottom:1px solid #292638;">12.11.2026</td><td style="padding:7px 4px;border-bottom:1px solid #292638;">APX-BELOHNUNG<br>GENEHMIGT</td><td align="right" style="padding:7px 4px;border-bottom:1px solid #292638;">27.777.777,78 AP.</td><td style="padding:7px 4px;border-bottom:1px solid #292638;">Manuelle APX-Belohnungsgutschrift im Gegenwert von 20.000 $…</td></tr>
          </table>
          <p style="margin:8px 0 0;color:#aaa7b5;font-size:10px;line-height:15px;">Hinweis: Die Beschreibungen mit Auslassungszeichen sind in der bereitgestellten Kontoübersicht ebenfalls gekürzt wiedergegeben.</p>
        </td></tr>

        <tr><td style="padding:22px 24px 4px;">
          <h2 style="margin:0 0 10px;color:#c9a84c;font-size:17px;">5. APX-Auszahlungsstatus</h2>
          <p style="margin:0;color:#d0ced8;font-size:12px;line-height:19px;">Für dieses Konto ist derzeit kein APX-Auszahlungsantrag erfasst. Der Ablauf ist manuell: Der Nutzer verbindet eine BNB-Smart-Chain-Wallet und stellt den Antrag. Danach sendet ein Administrator APX aus der Treasury-Wallet und hinterlegt den bestätigten Transaktions-Hash.</p>
        </td></tr>

        <tr><td style="padding:22px 24px 4px;">
          <h2 style="margin:0 0 10px;color:#c9a84c;font-size:17px;">6. Kontohinweise und nächste Schritte</h2>
          <ul style="margin:0;padding-left:19px;color:#d0ced8;font-size:12px;line-height:20px;">
            <li>Das Konto ist aktiv und der KYC-Status ist genehmigt.</li>
            <li>Das aktuelle APX-Belohnungsguthaben kann vorbehaltlich der Plattformregeln und des Mindestbetrags für einen berechtigten APX-Auszahlungsantrag verwendet werden.</li>
            <li>Die APX-Gutschrift im Gegenwert von 20.000 $ wurde als genehmigte Belohnungstransaktion erfasst und dem APXFund-Konto hinzugefügt.</li>
            <li>Die APX-Gutschrift ist keine automatische Blockchain-Überweisung. Für eine externe Wallet ist ein Auszahlungsantrag und anschließend eine manuelle Treasury-Auszahlung erforderlich.</li>
          </ul>
        </td></tr>

        <tr><td style="padding:22px 24px 26px;">
          <h2 style="margin:0 0 10px;color:#c9a84c;font-size:17px;">Hinweis zur Kontoübersicht</h2>
          <p style="margin:0;color:#aaa7b5;font-size:11px;line-height:18px;">Diese Übersicht wurde aus dem APXFund-Kontobuch erstellt und soll die Kontoposition, die erfassten Aktivitäten und die Behandlung der APX-Belohnungen verständlich erläutern. Sie ist kein Kontoauszug einer Bank, kein Steuerdokument und keine unabhängige Bewertung eines externen Marktpreises.</p>
        </td></tr>
        <tr><td align="center" style="padding:18px 20px;background:#090912;border-top:1px solid #292638;">
          <div style="color:#c9a84c;font-size:15px;font-weight:bold;letter-spacing:1px;">APX<span style="color:#ffffff;">Fund</span></div>
          <p style="margin:8px 0 0;color:#858292;font-size:10px;line-height:16px;">Vertrauliche Kontoinformationen · Erstellt am 12. November 2026</p>
          <p style="margin:5px 0 0;color:#6f6c7b;font-size:10px;">Diese Nachricht enthält vertrauliche Kontoinformationen und ist ausschließlich für den vorgesehenen Empfänger bestimmt.</p>
        </td></tr>
      </table>
      <div style="max-width:680px;padding:12px 8px;color:#666475;font-size:10px;line-height:15px;text-align:center;">APXFund · Vertrauliche Kontoübersicht</div>
    </td></tr>
  </table>
</body>
</html>`,
  },
]

function EmailTab() {
  const [logs, setLogs] = useState<any[]>([])
  const [logsLoading, setLogsLoading] = useState(true)
  const [view, setView] = useState<'compose' | 'sent'>('compose')
  const [recipientType, setRecipientType] = useState<'all' | 'custom'>('all')
  const [customEmails, setCustomEmails] = useState('')
  const [subject, setSubject] = useState('')
  const [bodyHtml, setBodyHtml] = useState('')
  const [sending, setSending] = useState(false)
  const [preview, setPreview] = useState(false)

  const fetchLogs = async () => {
    setLogsLoading(true)
    const res = await fetch('/api/admin/email')
    const data = await res.json()
    setLogs(data.logs || [])
    setLogsLoading(false)
  }

  useEffect(() => { if (view === 'sent') fetchLogs() }, [view])

  const loadTemplate = (tpl: typeof EMAIL_TEMPLATES[0]) => {
    setSubject(tpl.subject)
    setBodyHtml(tpl.body)
    toast.success(`Template loaded: ${tpl.name}`)
  }

  const sendEmail = async () => {
    if (!subject || !bodyHtml) return toast.error('Subject and body are required')
    if (recipientType === 'custom' && !customEmails.trim()) return toast.error('Enter at least one email')
    setSending(true)

    const payload: any = {
      recipientType,
      subject,
      bodyHtml,
    }

    if (recipientType === 'custom') {
      payload.customEmails = customEmails.split(/[\n,]+/).map((e: string) => e.trim()).filter((e: string) => e.includes('@'))
    }

    const res = await fetch('/api/admin/email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    const data = await res.json()
    if (res.ok) {
      toast.success(data.message)
      setSubject(''); setBodyHtml(''); setCustomEmails('')
    } else {
      toast.error(data.error || 'Failed to send')
    }
    setSending(false)
  }

  return (
    <div className="space-y-5">
      <div className="flex gap-2">
        {[{ id: 'compose', label: 'Compose', icon: Send }, { id: 'sent', label: 'Sent Emails', icon: Inbox }].map(({ id, label, icon: Icon }) => (
          <button key={id} onClick={() => setView(id as any)}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold transition-all ${view === id ? 'bg-[#c9a84c] text-[#0a0a14]' : 'bg-[#12121f] border border-[#1e1e35] text-gray-400 hover:text-white'}`}>
            <Icon size={14} /> {label}
          </button>
        ))}
      </div>

      {view === 'compose' && (
        <div className="grid lg:grid-cols-3 gap-5">
          {/* Compose form */}
          <div className="lg:col-span-2 space-y-5">
            <div className="card-dark p-6 space-y-4">
              <h3 className="font-bold flex items-center gap-2"><Mail size={16} className="text-[#c9a84c]" /> Compose Email</h3>

              {/* Recipient type */}
              <div>
                <label className="block text-xs font-semibold text-gray-400 uppercase tracking-widest mb-2">Recipients</label>
                <div className="flex gap-2">
                  {[
                    { id: 'all', label: 'All Active Users' },
                    { id: 'custom', label: 'Custom Emails' },
                  ].map(({ id, label }) => (
                    <button key={id} onClick={() => setRecipientType(id as any)}
                      className={`px-4 py-2 rounded-xl text-xs font-semibold border transition-all ${recipientType === id ? 'bg-[#c9a84c]/20 border-[#c9a84c] text-[#c9a84c]' : 'border-[#1e1e35] text-gray-400 hover:text-white'}`}>
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {recipientType === 'custom' && (
                <div>
                  <label className="block text-xs text-gray-400 mb-1.5">Email addresses <span className="text-gray-600">(one per line or comma-separated — registered or not)</span></label>
                  <textarea value={customEmails} onChange={e => setCustomEmails(e.target.value)} rows={4}
                    placeholder="user@example.com&#10;another@email.com"
                    className="w-full bg-[#0a0a14] border border-[#1e1e35] rounded-xl px-4 py-3 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-[#c9a84c] resize-none font-mono" />
                </div>
              )}

              {/* Subject */}
              <div>
                <label className="block text-xs text-gray-400 mb-1.5">Subject *</label>
                <input value={subject} onChange={e => setSubject(e.target.value)}
                  placeholder="Your email subject here"
                  className="w-full bg-[#0a0a14] border border-[#1e1e35] rounded-xl px-4 py-3 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-[#c9a84c]" />
              </div>

              {/* Body */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs text-gray-400">Email Body (HTML) *</label>
                  <button onClick={() => setPreview(!preview)}
                    className="text-xs text-[#c9a84c] hover:underline">
                    {preview ? 'Edit HTML' : 'Preview'}
                  </button>
                </div>
                {preview ? (
                  <div className="bg-white rounded-xl overflow-hidden" style={{ minHeight: 300 }}>
                    <iframe srcDoc={bodyHtml} className="w-full" style={{ height: 400, border: 'none' }} title="Email preview" />
                  </div>
                ) : (
                  <textarea value={bodyHtml} onChange={e => setBodyHtml(e.target.value)} rows={14}
                    placeholder="<div>Your HTML email content here...</div>"
                    className="w-full bg-[#0a0a14] border border-[#1e1e35] rounded-xl px-4 py-3 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-[#c9a84c] resize-none font-mono text-xs" />
                )}
              </div>

              <div className="flex gap-3">
                <button onClick={() => { setSubject(''); setBodyHtml('') }}
                  className="px-4 py-2.5 rounded-xl border border-[#1e1e35] text-gray-400 text-sm">
                  Clear
                </button>
                <button onClick={sendEmail} disabled={sending || !subject || !bodyHtml}
                  className="flex-1 btn-gold py-2.5 rounded-xl text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-50">
                  {sending ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                  {sending ? 'Sending...' : `Send Email${recipientType === 'all' ? ' to All Users' : ''}`}
                </button>
              </div>
            </div>
          </div>

          {/* Templates sidebar */}
          <div className="space-y-3">
            <div className="text-xs font-semibold uppercase tracking-widest text-gray-500">Quick Templates</div>
            {[...EMAIL_TEMPLATES, ...APX_TOKEN_TEMPLATES].map(tpl => (
              <button key={tpl.name} onClick={() => loadTemplate(tpl)}
                className="w-full text-left card-dark p-4 hover:border-[#c9a84c]/40 transition-all">
                <div className="text-sm font-semibold mb-1">{tpl.name}</div>
                <div className="text-xs text-gray-500 truncate">{tpl.subject}</div>
              </button>
            ))}
            <div className="card-dark p-4 border-blue-400/20">
              <div className="text-xs text-blue-400 font-semibold mb-1 flex items-center gap-1.5"><Eye size={11} /> Open Tracking</div>
              <p className="text-xs text-gray-500">A tracking pixel is automatically embedded in every email. Open status is visible in Sent Emails.</p>
            </div>
          </div>
        </div>
      )}

      {view === 'sent' && (
        <div className="card-dark overflow-hidden">
          {logsLoading ? <div className="flex items-center justify-center h-40"><div className="w-8 h-8 rounded-full border-2 border-[#c9a84c] border-t-transparent animate-spin" /></div> :
            logs.length === 0 ? <div className="text-center py-16 text-gray-600"><Inbox size={36} className="mx-auto mb-3 opacity-30" /><p>No emails sent yet</p></div> : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-[#0a0a14]">
                  <tr>{['Subject', 'Recipients', 'Sent', 'Open Status', 'Opens'].map(h => (
                    <th key={h} className="text-left px-5 py-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">{h}</th>
                  ))}</tr>
                </thead>
                <tbody className="divide-y divide-[#1e1e35]">
                  {logs.map((log: any) => (
                    <tr key={log.id} className="hover:bg-white/2">
                      <td className="px-5 py-4">
                        <div className="text-sm font-medium max-w-[220px] truncate">{log.subject}</div>
                      </td>
                      <td className="px-5 py-4 text-sm text-gray-400">{log.recipients?.length || 0}</td>
                      <td className="px-5 py-4 text-xs text-gray-500">{new Date(log.sentAt).toLocaleString()}</td>
                      <td className="px-5 py-4">
                        {log.openedAt ? (
                          <span className="flex items-center gap-1.5 text-xs text-green-400 font-semibold">
                            <CheckCircle size={12} /> Opened
                          </span>
                        ) : (
                          <span className="flex items-center gap-1.5 text-xs text-gray-600">
                            <Clock size={12} /> Not opened yet
                          </span>
                        )}
                        {log.openedAt && (
                          <div className="text-xs text-gray-600 mt-0.5">{new Date(log.openedAt).toLocaleString()}</div>
                        )}
                      </td>
                      <td className="px-5 py-4">
                        {log.openCount > 0 ? (
                          <span className="text-[#c9a84c] font-bold text-sm">{log.openCount}×</span>
                        ) : (
                          <span className="text-gray-600 text-xs">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────
// Create User Modal — injected into UsersTab via portal
// ─────────────────────────────────────────────────────────────────────
function CreateUserModal({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const [form, setForm] = useState({ fullName: '', email: '', password: '', country: '', phone: '', kycStatus: 'NONE' })
  const [loading, setLoading] = useState(false)

  const submit = async () => {
    if (!form.fullName || !form.email || !form.password) return toast.error('Name, email, and password are required')
    setLoading(true)
    const res = await fetch('/api/admin/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    })
    const data = await res.json()
    if (res.ok) { toast.success(data.message); onCreated(); onClose() }
    else toast.error(data.error)
    setLoading(false)
  }

  return (
    <div className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-[#12121f] border border-[#1e1e35] rounded-2xl w-full max-w-lg shadow-2xl">
        <div className="flex items-center justify-between p-6 border-b border-[#1e1e35]">
          <div className="flex items-center gap-2">
            <UserPlus size={18} className="text-[#c9a84c]" />
            <h3 className="font-bold text-lg">Create User Account</h3>
          </div>
          <button onClick={onClose} className="text-gray-500 hover:text-white"><X size={20} /></button>
        </div>
        <div className="p-6 space-y-4">
          {[
            { key: 'fullName', label: 'Full Name *', type: 'text', placeholder: 'John Doe' },
            { key: 'email', label: 'Email Address *', type: 'email', placeholder: 'user@email.com' },
            { key: 'password', label: 'Password *', type: 'password', placeholder: 'Min 8 characters' },
            { key: 'phone', label: 'Phone', type: 'text', placeholder: '+1 555 000 0000' },
            { key: 'country', label: 'Country', type: 'text', placeholder: 'Germany' },
          ].map(({ key, label, type, placeholder }) => (
            <div key={key}>
              <label className="block text-xs text-gray-400 mb-1.5">{label}</label>
              <input type={type} value={(form as any)[key]} onChange={e => setForm({ ...form, [key]: e.target.value })}
                placeholder={placeholder}
                className="w-full bg-[#0a0a14] border border-[#1e1e35] rounded-xl px-4 py-3 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-[#c9a84c]" />
            </div>
          ))}
          <div>
            <label className="block text-xs text-gray-400 mb-1.5">KYC Status</label>
            <select value={form.kycStatus} onChange={e => setForm({ ...form, kycStatus: e.target.value })}
              className="w-full bg-[#0a0a14] border border-[#1e1e35] rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-[#c9a84c]">
              <option value="NONE">None (default)</option>
              <option value="APPROVED">Approved (skip KYC)</option>
              <option value="PENDING">Pending</option>
            </select>
          </div>
        </div>
        <div className="flex gap-3 p-6 pt-0">
          <button onClick={onClose} className="flex-1 py-3 rounded-xl border border-[#1e1e35] text-gray-400 text-sm">Cancel</button>
          <button onClick={submit} disabled={loading}
            className="flex-1 btn-gold py-3 rounded-xl text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-50">
            {loading ? <Loader2 size={14} className="animate-spin" /> : <UserPlus size={14} />} Create User
          </button>
        </div>
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────
// Admin Investments Tab — view, pause, cancel, force-complete
// ─────────────────────────────────────────────────────────────────────
function InvestmentsTab() {
  const [investments, setInvestments] = useState<any[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [statusFilter, setStatusFilter] = useState('ACTIVE')
  const [acting, setActing] = useState<string | null>(null)

  const fetch_ = async (status = statusFilter) => {
    setLoading(true)
    const res = await fetch(`/api/admin/investments?status=${status}`)
    const data = await res.json()
    setInvestments(data.investments || [])
    setTotal(data.total || 0)
    setLoading(false)
  }

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { fetch_() }, [])

  const act = async (id: string, action: string, extra?: any) => {
    setActing(id + action)
    const res = await fetch('/api/admin/investments', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, action, ...extra }),
    })
    const data = await res.json()
    if (res.ok) { toast.success(data.message); fetch_() }
    else toast.error(data.error)
    setActing(null)
  }

  const daysLeft = (endDate: string) => Math.ceil((new Date(endDate).getTime() - Date.now()) / 86400000)

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h3 className="font-bold">Active Investments</h3>
          <p className="text-gray-500 text-sm">{total} total</p>
        </div>
        <div className="flex gap-2">
          {['ACTIVE', 'COMPLETED', 'CANCELLED', 'ALL'].map(s => (
            <button key={s} onClick={() => { setStatusFilter(s); fetch_(s) }}
              className={`text-xs px-3 py-1.5 rounded-lg border font-semibold transition-all ${statusFilter === s ? 'bg-[#c9a84c] text-[#0a0a14] border-[#c9a84c]' : 'border-[#1e1e35] text-gray-400 hover:text-white'}`}>
              {s}
            </button>
          ))}
        </div>
      </div>

      <div className="card-dark overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center h-40">
            <div className="w-8 h-8 rounded-full border-2 border-[#c9a84c] border-t-transparent animate-spin" />
          </div>
        ) : investments.length === 0 ? (
          <div className="text-center py-16 text-gray-600">
            <TrendingUp size={36} className="mx-auto mb-3 opacity-30" />
            <p>No {statusFilter.toLowerCase()} investments</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-[#0a0a14]">
                <tr>
                  {['Investor', 'Plan', 'Capital', 'Expected Profit', 'Matures', 'Auto-Reinvest', 'Actions'].map(h => (
                    <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1e1e35]">
                {investments.map((inv: any) => {
                  const days = daysLeft(inv.endDate)
                  const isActing = acting?.startsWith(inv.id)
                  return (
                    <tr key={inv.id} className="hover:bg-white/2">
                      <td className="px-4 py-3">
                        <div className="text-sm font-semibold">{inv.user.fullName}</div>
                        <div className="text-xs text-gray-500">{inv.user.email}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-sm font-semibold">{inv.plan.name}</div>
                        <div className="text-xs text-gray-500">{inv.plan.roiPercent}% / {inv.plan.durationDays}d</div>
                      </td>
                      <td className="px-4 py-3 text-sm font-bold text-[#c9a84c]">${inv.amount.toLocaleString()}</td>
                      <td className="px-4 py-3 text-sm font-bold text-green-400">+${inv.expectedProfit.toFixed(2)}</td>
                      <td className="px-4 py-3">
                        <div className={`text-xs font-semibold ${days <= 1 ? 'text-red-400' : days <= 3 ? 'text-yellow-400' : 'text-gray-300'}`}>
                          {inv.status === 'ACTIVE' ? (days <= 0 ? 'Due now' : `${days}d left`) : inv.status}
                        </div>
                        <div className="text-xs text-gray-600">{new Date(inv.endDate).toLocaleDateString()}</div>
                      </td>
                      <td className="px-4 py-3">
                        <button onClick={() => act(inv.id, 'toggleAutoReinvest')}
                          className={`text-xs px-2.5 py-1 rounded-full font-semibold border transition-all ${inv.autoReinvest ? 'text-green-400 border-green-400/30 bg-green-400/10' : 'text-gray-500 border-gray-700'}`}>
                          {inv.autoReinvest ? 'ON' : 'OFF'}
                        </button>
                      </td>
                      <td className="px-4 py-3">
                        {inv.status === 'ACTIVE' && (
                          <div className="flex gap-1.5 flex-wrap">
                            <button onClick={() => act(inv.id, inv.isPaused ? 'resume' : 'pause')}
                              disabled={!!isActing}
                              className={`text-xs px-2.5 py-1.5 rounded-lg border transition-all ${inv.isPaused ? 'border-green-400/30 text-green-400 hover:bg-green-400/10' : 'border-yellow-400/30 text-yellow-400 hover:bg-yellow-400/10'}`}>
                              {inv.isPaused ? '▶ Resume' : '⏸ Pause'}
                            </button>
                            <button onClick={() => { if (confirm('Force complete this investment and credit user?')) act(inv.id, 'complete') }}
                              disabled={!!isActing}
                              className="text-xs px-2.5 py-1.5 rounded-lg border border-green-400/30 text-green-400 hover:bg-green-400/10 transition-all">
                              Complete
                            </button>
                            <button onClick={() => { if (confirm('Cancel and refund capital to user balance?')) act(inv.id, 'cancel') }}
                              disabled={!!isActing}
                              className="text-xs px-2.5 py-1.5 rounded-lg border border-red-400/30 text-red-400 hover:bg-red-400/10 transition-all">
                              Cancel
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}

// ─── APX Redemptions Tab ──────────────────────────────────────────────────────
function ApxRedemptionsTab() {
  const [rows, setRows] = useState<any[]>([])
  const [filter, setFilter] = useState('PENDING')
  const [note, setNote] = useState('')
  const [workingId, setWorkingId] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const [manualUserId, setManualUserId] = useState('')
  const [manualAmount, setManualAmount] = useState('')
  const [manualWallet, setManualWallet] = useState('')
  const [manualTxHash, setManualTxHash] = useState('')
  const [manualNote, setManualNote] = useState('')
  const [manualUsers, setManualUsers] = useState<any[]>([])
  const [manualLoading, setManualLoading] = useState(false)

  const load = async () => {
    setLoading(true)
    try {
      const res = await fetch(`/api/admin/apx-redemptions?status=${filter}`)
      const data = await res.json()
      setRows(data.requests || [])
    } finally {
      setLoading(false)
    }
  }

  const loadUsers = async () => {
    const res = await fetch('/api/admin/users?limit=200')
    const data = await res.json()
    setManualUsers(data.users || [])
  }

  useEffect(() => {
    load()
  }, [filter])

  useEffect(() => {
    loadUsers()
  }, [])

  const runAction = async (id: string, action: 'approve' | 'reject') => {
    setWorkingId(id)

    const res = await fetch('/api/admin/apx-redemptions', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        redemptionId: id,
        action,
        adminNote: note || undefined,
      }),
    })

    const data = await res.json()

    if (!res.ok) {
      toast.error(data.error || 'Action failed')
    } else {
      toast.success(data.message)
      setNote('')
      await load()
    }

    setWorkingId(null)
  }

  const manualDebit = async () => {
    const amount = Number(manualAmount)

    if (!manualUserId) {
      toast.error('Select a user')
      return
    }

    if (!amount || amount <= 0) {
      toast.error('Enter a valid APX amount')
      return
    }

    if (!manualWallet.trim()) {
      toast.error('Enter the receiving wallet address')
      return
    }

    if (!manualTxHash.trim()) {
      toast.error('Enter the BSC transaction hash')
      return
    }

    const confirmed = window.confirm(
      `Record a manual payout of ${amount.toLocaleString()} APX for the selected user?\n\nThis will permanently debit the user's APX balance.`
    )

    if (!confirmed) return

    setManualLoading(true)

    try {
      const res = await fetch('/api/admin/apx/manual-debit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: manualUserId,
          amount,
          walletAddress: manualWallet.trim(),
          txHash: manualTxHash.trim(),
          adminNote: manualNote.trim() || undefined,
        }),
      })

      const data = await res.json()

      if (!res.ok) {
        toast.error(data.error || 'Manual APX debit failed')
        return
      }

      toast.success(
        `${amount.toLocaleString()} APX debited successfully. Remaining balance: ${Number(data.remainingApx).toLocaleString()} APX`
      )

      setManualUserId('')
      setManualAmount('')
      setManualWallet('')
      setManualTxHash('')
      setManualNote('')
    } catch {
      toast.error('Unable to record manual APX debit')
    } finally {
      setManualLoading(false)
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-black flex items-center gap-2">
          <Coins size={18} className="text-[#c9a84c]" />
          APX Redemption Queue
        </h2>
        <p className="text-xs text-gray-500 mt-1">
          Normal redemption converts APX to USD. Manual APX debit records an external APX payout.
        </p>
      </div>

      <div className="card-dark p-5">
        <div className="mb-4">
          <h3 className="text-sm font-black text-white">
            Manual APX Debit
          </h3>
          <p className="text-xs text-gray-500 mt-1">
            Use only when APX has already been sent externally from the platform wallet.
This permanently debits the selected user&apos;s APX balance and creates an audit transaction.          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="text-xs text-gray-500 block mb-2">
              User
            </label>
            <select
              value={manualUserId}
              onChange={e => setManualUserId(e.target.value)}
              className="w-full bg-[#0a0a14] border border-[#1e1e35] rounded-xl px-4 py-3 text-sm text-white focus:outline-none focus:border-[#c9a84c]"
            >
              <option value="">Select user</option>
              {manualUsers.map(user => (
                <option key={user.id} value={user.id}>
                  {user.fullName} — {user.email}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-xs text-gray-500 block mb-2">
              APX Amount
            </label>
            <input
              type="number"
              min="0"
              step="0.01"
              value={manualAmount}
              onChange={e => setManualAmount(e.target.value)}
              placeholder="200"
              className="w-full bg-[#0a0a14] border border-[#1e1e35] rounded-xl px-4 py-3 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-[#c9a84c]"
            />
          </div>

          <div>
            <label className="text-xs text-gray-500 block mb-2">
              Receiving BSC Wallet
            </label>
            <input
              value={manualWallet}
              onChange={e => setManualWallet(e.target.value)}
              placeholder="0x..."
              className="w-full bg-[#0a0a14] border border-[#1e1e35] rounded-xl px-4 py-3 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-[#c9a84c]"
            />
          </div>

          <div>
            <label className="text-xs text-gray-500 block mb-2">
              BSC Transaction Hash
            </label>
            <input
              value={manualTxHash}
              onChange={e => setManualTxHash(e.target.value)}
              placeholder="0x..."
              className="w-full bg-[#0a0a14] border border-[#1e1e35] rounded-xl px-4 py-3 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-[#c9a84c]"
            />
          </div>

          <div className="md:col-span-2">
            <label className="text-xs text-gray-500 block mb-2">
              Admin Note
            </label>
            <input
              value={manualNote}
              onChange={e => setManualNote(e.target.value)}
              placeholder="Manual APX payout"
              className="w-full bg-[#0a0a14] border border-[#1e1e35] rounded-xl px-4 py-3 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-[#c9a84c]"
            />
          </div>
        </div>

        <div className="mt-4 flex justify-end">
          <button
            disabled={manualLoading}
            onClick={manualDebit}
            className="px-5 py-2.5 rounded-xl text-sm font-bold bg-[#c9a84c] text-[#0a0a14] hover:opacity-90 disabled:opacity-50"
          >
            {manualLoading ? 'Processing...' : 'DEBIT APX'}
          </button>
        </div>
      </div>

      <div className="flex gap-2 flex-wrap">
        {['PENDING', 'SETTLED', 'REJECTED', 'ALL'].map(s => (
          <button
            key={s}
            onClick={() => setFilter(s)}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
              filter === s
                ? 'bg-[#c9a84c] text-[#0a0a14]'
                : 'bg-[#12121f] border border-[#1e1e35] text-gray-400 hover:text-white'
            }`}
          >
            {s}
          </button>
        ))}
      </div>

      <div className="card-dark p-4">
        <label className="text-xs text-gray-500 block mb-2">
          Admin Note (optional — shown to investor on rejection)
        </label>
        <input
          value={note}
          onChange={e => setNote(e.target.value)}
          className="w-full bg-[#0a0a14] border border-[#1e1e35] rounded-xl px-4 py-3 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-[#c9a84c]"
          placeholder="Reason for rejection or settlement note"
        />
      </div>

      <div className="card-dark overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-[#0a0a14]">
            <tr>
              {['Investor', 'APX Amount', 'USD Value', 'Rate', 'Status', 'Requested', 'Actions'].map(h => (
                <th
                  key={h}
                  className="text-left px-4 py-3 text-xs text-gray-500 uppercase tracking-wider"
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>

          <tbody className="divide-y divide-[#1e1e35]">
            {rows.map(r => (
              <tr key={r.id} className="hover:bg-[#12121f]/50">
                <td className="px-4 py-3">
                  <div className="font-semibold">{r.user?.fullName}</div>
                  <div className="text-xs text-gray-500">{r.user?.email}</div>
                </td>

                <td className="px-4 py-3 font-mono">
                  {r.amount.toLocaleString('en-US', { maximumFractionDigits: 2 })} APX
                </td>

                <td className="px-4 py-3 text-green-400 font-semibold">
                  ${r.usdValue.toFixed(2)}
                </td>

                <td className="px-4 py-3 text-xs text-gray-500">
                  ${r.rateUsd}/APX
                </td>

                <td className="px-4 py-3">
                  <span
                    className={`text-xs px-2 py-1 rounded-full ${
                      r.status === 'SETTLED'
                        ? 'bg-green-500/10 text-green-400'
                        : r.status === 'REJECTED'
                          ? 'bg-red-500/10 text-red-400'
                          : 'bg-yellow-500/10 text-yellow-400'
                    }`}
                  >
                    {r.status}
                  </span>
                </td>

                <td className="px-4 py-3 text-xs text-gray-500">
                  {new Date(r.requestedAt).toLocaleString()}
                </td>

                <td className="px-4 py-3">
                  {r.status === 'PENDING' && (
                    <div className="flex gap-2">
                      <button
                        disabled={workingId === r.id}
                        onClick={() => runAction(r.id, 'approve')}
                        className="px-3 py-1.5 rounded-lg text-xs border border-green-500/30 text-green-400 hover:bg-green-500/10 disabled:opacity-60 font-semibold"
                      >
                        Approve + Credit USD
                      </button>

                      <button
                        disabled={workingId === r.id}
                        onClick={() => runAction(r.id, 'reject')}
                        className="px-3 py-1.5 rounded-lg text-xs border border-red-500/30 text-red-400 hover:bg-red-500/10 disabled:opacity-60"
                      >
                        Reject
                      </button>
                    </div>
                  )}

                  {(r.status === 'SETTLED' || r.status === 'REJECTED') && (
                    <span className="text-xs text-gray-600">
                      {r.adminNote || '—'}
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {rows.length === 0 && !loading && (
          <div className="p-8 text-center text-sm text-gray-500">
            No redemption requests for this filter.
          </div>
        )}

        {loading && (
          <div className="p-8 flex justify-center">
            <Loader2 size={20} className="animate-spin text-gray-500" />
          </div>
        )}
      </div>
    </div>
  )
}
