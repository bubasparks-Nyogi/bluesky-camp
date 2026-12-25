'use client'
import { useEffect, useState } from 'react'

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
  /** 承認待ち提案（menu_proposals）のID。にょぎ専用API経由の場合のみ */
  proposalId?: string
}

interface Props {
  /** 承認登録が完了したときに呼ばれる（品目一覧へ反映するため） */
  onApproved: (item: unknown) => void
}

// 在庫食材から料理案を提案させ、承認した案だけを料理品目として登録するパネル。
// 主経路はにょぎ経由（在庫データをコピー→にょぎに提案してもらう→返答を貼り付け）で、
// サイト側のAI利用料がかからない。サイトAIでの提案も残してある（利用料あり）。
// 承認前の提案はDBに保存されず、公開メニューにも載らない。
export default function MenuProposalPanel({ onApproved }: Props) {
  const [proposals, setProposals] = useState<Proposal[]>([])
  const [pending, setPending] = useState<Proposal[]>([])
  const [loading, setLoading] = useState(false)
  const [copying, setCopying] = useState(false)
  const [pasting, setPasting] = useState(false)
  const [pasteText, setPasteText] = useState('')
  const [requestText, setRequestText] = useState<string | null>(null)
  const [approving, setApproving] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  // にょぎ専用APIから投入された承認待ち提案を読み込む
  // （マイグレーション未適用等で失敗しても画面はそのまま使える）
  useEffect(() => {
    fetch('/api/admin/items/menu-proposals/pending')
      .then(res => (res.ok ? res.json() : null))
      .then(json => { if (json) setPending(json.proposals ?? []) })
      .catch(() => {})
  }, [])

  // 手順1: 在庫データをにょぎへ渡すテキストとしてコピーする
  const copyInventory = async () => {
    setCopying(true)
    setError(null)
    setMessage(null)
    try {
      const res = await fetch('/api/admin/items/menu-proposals/inventory')
      const json = await res.json().catch(() => ({}))
      if (!res.ok) { setError(json.error ?? '在庫データの取得に失敗しました'); return }
      const text = json.requestText as string
      try {
        await navigator.clipboard.writeText(text)
        setRequestText(null)
        setMessage('在庫データをコピーしました。にょぎのチャットに貼り付けてください')
      } catch {
        // クリップボードが使えない環境ではテキストを表示して手動コピーしてもらう
        setRequestText(text)
        setMessage('下のテキストを全てコピーして、にょぎのチャットに貼り付けてください')
      }
    } catch {
      setError('在庫データの取得に失敗しました')
    } finally {
      setCopying(false)
    }
  }

  // 手順2: にょぎの返答（提案JSON）を貼り付けて読み込む
  const loadPasted = async () => {
    setPasting(true)
    setError(null)
    setMessage(null)
    try {
      const res = await fetch('/api/admin/items/menu-proposals/paste', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: pasteText }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) { setError(json.error ?? '提案の読み込みに失敗しました'); return }
      setProposals(json.proposals ?? [])
      setPasteText('')
      setMessage('にょぎの提案を読み込みました。承認した案だけ登録されます')
    } catch {
      setError('提案の読み込みに失敗しました')
    } finally {
      setPasting(false)
    }
  }

  // 従来経路: サイト側AIで提案（Anthropic APIの利用料がかかる）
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
          ...(p.proposalId ? { proposalId: p.proposalId } : {}),
        }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) { setError(json.error ?? '登録に失敗しました'); return }
      setProposals(list => list.filter(x => x.name !== p.name))
      setPending(list => list.filter(x => x.proposalId !== p.proposalId))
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

  // 承認待ち提案の却下（状態を rejected にして一覧から消す）
  const reject = async (p: Proposal) => {
    if (!p.proposalId) return
    setApproving(p.name)
    setError(null)
    try {
      const res = await fetch('/api/admin/items/menu-proposals/pending', {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: p.proposalId }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) { setError(json.error ?? '却下に失敗しました'); return }
      setPending(list => list.filter(x => x.proposalId !== p.proposalId))
      setMessage(`「${p.name}」を却下しました`)
    } catch {
      setError('却下に失敗しました')
    } finally {
      setApproving(null)
    }
  }

  const renderProposal = (p: Proposal, onDismiss: (p: Proposal) => void, dismissLabel: string) => (
    <div key={p.proposalId ?? p.name} className="border border-warm-100 rounded-xl p-4 bg-warm-50">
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
          <button onClick={() => onDismiss(p)} disabled={approving !== null}
            className="text-xs px-3 py-1.5 rounded-lg bg-warm-100 text-warm-600 hover:bg-warm-200 disabled:opacity-50">
            {dismissLabel}
          </button>
        </div>
      </div>
    </div>
  )

  const busy = loading || copying || pasting || approving !== null

  return (
    <div className="bg-white border border-warm-100 rounded-xl p-4">
      <h2 className="font-bold text-warm-700">🤖 AIメニュー提案</h2>
      <p className="text-xs text-warm-400 mt-1">
        在庫のある食材から料理案を出します。承認した案だけが料理品目として登録され、ホームメニューに掲載されます。
      </p>

      <div className="mt-3 space-y-2">
        <p className="text-sm font-bold text-warm-600">にょぎに頼む（利用料なし）</p>
        <div className="flex items-center gap-2 flex-wrap">
          <button onClick={copyInventory} disabled={busy}
            className="bg-warm-500 hover:bg-warm-600 disabled:opacity-50 text-white font-bold px-4 py-2 rounded-lg text-sm">
            {copying ? '取得中…' : '1. 在庫データをコピー'}
          </button>
          <span className="text-xs text-warm-400">にょぎのチャットに貼り付けて、返ってきた提案を下に貼り付けます</span>
        </div>
        {requestText && (
          <textarea readOnly value={requestText} rows={6}
            onFocus={e => e.target.select()}
            className="w-full border border-warm-200 rounded-lg p-2 text-xs" />
        )}
        <textarea value={pasteText} onChange={e => setPasteText(e.target.value)} rows={4}
          placeholder="2. にょぎの返答（提案JSON）をここに貼り付け"
          className="w-full border border-warm-200 rounded-lg p-2 text-sm" />
        <button onClick={loadPasted} disabled={busy || !pasteText.trim()}
          className="bg-warm-500 hover:bg-warm-600 disabled:opacity-50 text-white font-bold px-4 py-2 rounded-lg text-sm">
          {pasting ? '読み込み中…' : '提案を読み込む'}
        </button>
      </div>

      <div className="mt-4 pt-3 border-t border-warm-100 flex items-center gap-2 flex-wrap">
        <button onClick={fetchProposals} disabled={busy}
          className="bg-warm-100 hover:bg-warm-200 disabled:opacity-50 text-warm-600 font-bold px-3 py-1.5 rounded-lg text-xs">
          {loading ? '提案を考え中…' : 'サイトAIで提案してもらう'}
        </button>
        <span className="text-xs text-warm-400">こちらはAI利用料が1回ごとに少しかかります</span>
      </div>

      {error && <p className="text-red-500 text-sm mt-2">{error}</p>}
      {message && <p className="text-green-600 text-sm mt-2">{message}</p>}

      {pending.length > 0 && (
        <div className="space-y-3 mt-4">
          <p className="text-sm font-bold text-warm-600">承認待ちの提案（にょぎから {pending.length}件）</p>
          {pending.map(p => renderProposal(p, reject, '却下'))}
        </div>
      )}

      {proposals.length > 0 && (
        <div className="space-y-3 mt-4">
          {proposals.map(p => renderProposal(p, dismiss, '見送る'))}
        </div>
      )}
    </div>
  )
}
