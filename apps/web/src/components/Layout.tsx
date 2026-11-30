import { Link, NavLink, Outlet, useNavigate } from 'react-router';
import { useCurrentUser, useLogout } from '../features/auth/use-auth';
import { useCart } from '../features/cart/CartContext';

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  `rounded-md px-3 py-2 text-sm font-medium ${
    isActive ? 'bg-brand-50 text-brand-700' : 'text-stone-600 hover:text-stone-900'
  }`;

export function Layout() {
  const { summary } = useCart();
  const { data: user } = useCurrentUser();
  const logout = useLogout();
  const navigate = useNavigate();

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-10 border-b border-stone-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-3">
          <Link to="/" className="text-2xl font-bold tracking-tight text-brand-600">
            Acorde
          </Link>
          <nav className="flex flex-wrap items-center gap-1">
            <NavLink to="/" end className={navLinkClass}>
              Loja
            </NavLink>
            {user && (
              <NavLink to="/pedidos" className={navLinkClass}>
                Meus pedidos
              </NavLink>
            )}
            <NavLink to="/carrinho" className={navLinkClass}>
              Carrinho
              {summary.itemCount > 0 && (
                <span className="ml-1.5 rounded-full bg-brand-600 px-2 py-0.5 text-xs text-white">
                  {summary.itemCount}
                </span>
              )}
            </NavLink>
            {user ? (
              <button
                type="button"
                className="rounded-md px-3 py-2 text-sm text-stone-600 hover:text-stone-900"
                onClick={() => logout.mutate(undefined, { onSuccess: () => navigate('/') })}
              >
                Sair ({user.name.split(' ')[0]})
              </button>
            ) : (
              <NavLink to="/login" className={navLinkClass}>
                Entrar
              </NavLink>
            )}
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        <Outlet />
      </main>

      <footer className="border-t border-stone-200 py-6 text-center text-sm text-stone-500">
        Acorde · projeto de demonstração · pagamentos no sandbox da Juntos Se Faz
      </footer>
    </div>
  );
}
