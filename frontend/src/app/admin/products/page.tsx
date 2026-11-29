'use client'

import { useEffect, useState } from 'react'

type Product = { id: string; name: string; price: number; stock: number; description?: string | null; imageUrl?: string | null }

export default function AdminProductsPage() {
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [editing, setEditing] = useState<Record<string, Partial<Product>>>({})

  const token = typeof window !== 'undefined' ? localStorage.getItem('brewlite_token') : null
  const role = typeof window !== 'undefined' ? localStorage.getItem('brewlite_user_role') : null

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const res = await fetch('http://localhost:8000/products')
      const data = await res.json()
      setProducts(Array.isArray(data) ? data : [])
    } catch {
      setError('Không tải được danh sách sản phẩm.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void load() }, [])

  const save = async (id: string) => {
    const patch = editing[id]
    if (!patch) return
    try {
      const res = await fetch(`http://localhost:8000/products/${id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(patch),
      })
      if (!res.ok) {
        const d = await res.json().catch(() => ({}))
        throw new Error(d?.message || 'Cập nhật thất bại')
      }
      setEditing((prev) => { const n = { ...prev }; delete n[id]; return n })
      await load()
    } catch (e) {
      alert(e instanceof Error ? e.message : 'Lỗi')
    }
  }

  const remove = async (id: string) => {
    if (!confirm('Xóa sản phẩm này?')) return
    try {
      const res = await fetch(`http://localhost:8000/products/${id}`, {
        method: 'DELETE',
        headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      })
      if (!res.ok) {
        const d = await res.json().catch(() => ({}))
        throw new Error(d?.message || 'Xóa thất bại')
      }
      await load()
    } catch (e) {
      alert(e instanceof Error ? e.message : 'Lỗi')
    }
  }

  if (role !== 'ADMIN') {
    return <main className="p-8"><h1 className="text-xl font-bold">Chỉ admin mới được truy cập.</h1></main>
  }

  return (
    <main className="max-w-4xl mx-auto p-6">
      <h1 className="text-2xl font-bold mb-4">Quản lý sản phẩm (Admin)</h1>
      {loading && <p>Đang tải...</p>}
      {error && <p className="text-red-600">{error}</p>}
      <div className="space-y-4">
        {products.map((p) => {
          const e = editing[p.id] || {}
          return (
            <div key={p.id} className="border rounded-xl p-4 bg-white shadow-sm">
              <p className="font-semibold">{p.name} <span className="text-xs text-gray-400">({p.id})</span></p>
              <div className="grid grid-cols-3 gap-3 mt-3">
                <input
                  className="border rounded px-2 py-1"
                  placeholder="Tên"
                  defaultValue={p.name}
                  onChange={(ev) => setEditing((prev) => ({ ...prev, [p.id]: { ...prev[p.id], name: ev.target.value } }))}
                />
                <input
                  className="border rounded px-2 py-1"
                  placeholder="Giá"
                  type="number"
                  defaultValue={p.price}
                  onChange={(ev) => setEditing((prev) => ({ ...prev, [p.id]: { ...prev[p.id], price: Number(ev.target.value) } }))}
                />
                <input
                  className="border rounded px-2 py-1"
                  placeholder="Tồn kho"
                  type="number"
                  defaultValue={p.stock}
                  onChange={(ev) => setEditing((prev) => ({ ...prev, [p.id]: { ...prev[p.id], stock: Number(ev.target.value) } }))}
                />
              </div>
              <div className="mt-3 flex gap-2">
                <button onClick={() => save(p.id)} className="px-3 py-1.5 bg-blue-600 text-white rounded text-sm">Lưu</button>
                <button onClick={() => remove(p.id)} className="px-3 py-1.5 bg-rose-600 text-white rounded text-sm">Xóa</button>
              </div>
            </div>
          )
        })}
      </div>
    </main>
  )
}