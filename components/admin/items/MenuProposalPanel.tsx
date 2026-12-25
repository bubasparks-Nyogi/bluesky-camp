'use client'
import { useState } from 'react'

interface ProposalIngredient {
  itemId: string
  name: string
  unit: string
  quantity: number
}

interface Proposal {
  name: string
  description: string
  suggestedPrice: number
  estimatedCost: number
  hasMissingCost: boolean
  ingredients: ProposalIngredient[]
}

interface Props {
  /** 承認登録が完了したときに呼ばれる（品目一覧へ反映するため） */
  onApproved: (item: unknown) => void
}

// 在庫食材からAIに料理案を提案させ、承認した案だけを料理品目として登録するパネル。
// 承認前の提案はDBに保存されず、公開メニューにも載らない。
export default function MenuProposalPanel({ onApproved }: Props) {
  const [proposals, setProposals] = useState<Proposal[]>([])
  const [loading, setLoading] = useState(false)
  const [approving, setApproving] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  const fetchProposals = async () => {
    setLoading(true)
    setError(null)
    setMessage(null)
    try {
      const res = await fetch('/api/admin/items/menu-proposals', { method: 'POST' })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) { setError(json.error ?? 'AIメニュー提案に失敗しました'); return }
      setProposals(json.proposals ?? [])
      if ((json.proposals ?? []).length === 0)
        setMessage('提案できる料理がありませんでした。食材の在庫を増やして再度お試しください')
    } catch {
      setError('AIメニュー提案に失敗しました')
    } finally {
      setLoading(false)
    }
  }

  const approve = async (p: Proposal) => {
    setApproving(p.name)
    setError(null)
    try {
      const res = await fetch('/api/admin/items/menu-proposals/approve', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: p.name,
          description: p.description,
          suggestedPrice: p.suggestedPrice,
          ingredients: p.ingredients.map(i => ({ itemId: i.itemId, quantity: i.quantity })),
        }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) { setError(json.error ?? '登録に失敗しました'); return }
      setProposals(list => list.filter(x => x.name !== p.name))
      setMessage(`「${p.name}」を料理品目として登録し、ホームメニューに掲載しました`)
      onApproved(json.item)
    } catch {
      setError('登録に失敗しました')
    } finally {
      setApproving(null)
    }
  }

  const dismiss = (p: Proposal) =>
    setProposals(list => list.filter(x => x.name !== p.name))

  return (
    <div className="bg-white border border-warm-100 rounded-xl p-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <h2 className="font-bold text-warm-700">🤖 AIメニュー提案</h2>
        <button onClick={fetchProposals} disabled={loading}
          className="bg-warm-500 hover:bg-warm-600 disabled:opacity-50 text-white font-bold px-4 py-2 rounded-lg text-sm">
          {loading ? '提案を考え中…' : '在庫食材から提案してもらう'}
        </button>
      </div>
      <p className="text-xs text-warm-400 mt-1">
        在庫のある食材から料理案を出します。承認した案だけが料理品目として登録され、ホームメニューに掲載されます。
      </p>
      {error && <p className="text-red-500 text-sm mt-2">{error}</p>}
      {message && <p className="text-green-600 text-sm mt-2">{message}</p>}

      {proposals.length > 0 && (
        <div className="space-y-3 mt-4">
          {proposals.map(p => (
            <div key={p.name} className="border border-warm-100 rounded-xl p-4 bg-warm-50">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <span className="font-medium text-warm-700">{p.name}</span>
                  {p.description && <p className="text-sm text-warm-500 mt-1">{p.description}</p>}
                  <p className="text-sm text-warm-500 mt-1">
                    食材: {p.ingredients.map(i => `${i.name} ${i.quantity}${i.unit}`).join('、')}
                  </p>
                  <p className="text-sm text-warm-500 mt-1">
                    原価目安 ¥{p.estimatedCost.toLocaleString()}
                    {p.hasMissingCost && '（原価未設定の食材あり）'}
                    {' ・ '}売値目安 ¥{p.suggestedPrice.toLocaleString()}
                  </p>
                </div>
                <div className="flex flex-col gap-1.5 shrink-0">
                  <button onClick={() => approve(p)} disabled={approving !== null}
                    className="text-xs px-3 py-1.5 rounded-lg bg-green-500 hover:bg-green-600 disabled:opacity-50 text-white font-bold">
                    {approving === p.name ? '登録中…' : '承認して登録'}
                  </button>
                  <button onClick={() => dismiss(p)} disabled={approving !== null}
                    className="text-xs px-3 py-1.5 rounded-lg bg-warm-100 text-warm-600 hover:bg-warm-200 disabled:opacity-50">
                    見送る
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
