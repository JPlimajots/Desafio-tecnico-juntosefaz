import { Route, Routes } from 'react-router';

/** Estrutura base. As páginas (catálogo, carrinho, checkout, pedidos) entram nos próximos módulos. */
export function App() {
  return (
    <div className="min-h-screen">
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
          <span className="text-xl font-bold text-brand-600">Acorde</span>
          <span className="text-sm text-stone-500">Loja de instrumentos musicais</span>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-10">
        <Routes>
          <Route
            path="*"
            element={
              <p className="text-stone-600">Em construção: o catálogo chega no próximo módulo.</p>
            }
          />
        </Routes>
      </main>
    </div>
  );
}
