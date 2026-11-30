import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router';
import { Button, ErrorState, Field } from '../components/ui';
import { useCurrentUser, useLogin, useRegister } from '../features/auth/use-auth';
import { ApiError } from '../lib/api';

/** Só aceita voltar para caminhos internos (evita redirecionar para outro site). */
function useRedirectTarget() {
  const [params] = useSearchParams();
  const redirect = params.get('redirect') ?? '/';
  return redirect.startsWith('/') && !redirect.startsWith('//') ? redirect : '/';
}

export function LoginPage() {
  const navigate = useNavigate();
  const redirect = useRedirectTarget();
  const { data: user } = useCurrentUser();
  const login = useLogin();
  const [form, setForm] = useState({ email: '', password: '' });

  if (user) return <Navigate to={redirect} replace />;

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    login.mutate(form, { onSuccess: () => navigate(redirect, { replace: true }) });
  }

  const errors = login.error instanceof ApiError ? login.error.fieldErrors() : {};

  return (
    <AuthCard title="Entrar">
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <Field
          label="E-mail"
          type="email"
          autoComplete="email"
          required
          value={form.email}
          onChange={(event) => setForm({ ...form, email: event.target.value })}
          error={errors.email}
        />
        <Field
          label="Senha"
          type="password"
          autoComplete="current-password"
          required
          value={form.password}
          onChange={(event) => setForm({ ...form, password: event.target.value })}
          error={errors.password}
        />
        {login.error && Object.keys(errors).length === 0 && <ErrorState error={login.error} />}
        <Button type="submit" className="w-full" disabled={login.isPending}>
          {login.isPending ? 'Entrando…' : 'Entrar'}
        </Button>
      </form>
      <p className="mt-4 text-center text-sm text-stone-600">
        Ainda não tem conta?{' '}
        <Link
          to={`/cadastro?redirect=${encodeURIComponent(redirect)}`}
          className="font-medium text-brand-700 underline"
        >
          Criar conta
        </Link>
      </p>
    </AuthCard>
  );
}

export function RegisterPage() {
  const navigate = useNavigate();
  const redirect = useRedirectTarget();
  const { data: user } = useCurrentUser();
  const register = useRegister();
  const [form, setForm] = useState({ name: '', email: '', password: '' });

  if (user) return <Navigate to={redirect} replace />;

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    register.mutate(form, { onSuccess: () => navigate(redirect, { replace: true }) });
  }

  const errors = register.error instanceof ApiError ? register.error.fieldErrors() : {};

  return (
    <AuthCard title="Criar conta">
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <Field
          label="Nome"
          autoComplete="name"
          required
          value={form.name}
          onChange={(event) => setForm({ ...form, name: event.target.value })}
          error={errors.name}
        />
        <Field
          label="E-mail"
          type="email"
          autoComplete="email"
          required
          value={form.email}
          onChange={(event) => setForm({ ...form, email: event.target.value })}
          error={errors.email}
        />
        <Field
          label="Senha (mínimo 8 caracteres)"
          type="password"
          autoComplete="new-password"
          required
          value={form.password}
          onChange={(event) => setForm({ ...form, password: event.target.value })}
          error={errors.password}
        />
        {register.error && Object.keys(errors).length === 0 && (
          <ErrorState error={register.error} />
        )}
        <Button type="submit" className="w-full" disabled={register.isPending}>
          {register.isPending ? 'Criando conta…' : 'Criar conta'}
        </Button>
      </form>
      <p className="mt-4 text-center text-sm text-stone-600">
        Já tem conta?{' '}
        <Link
          to={`/login?redirect=${encodeURIComponent(redirect)}`}
          className="font-medium text-brand-700 underline"
        >
          Entrar
        </Link>
      </p>
    </AuthCard>
  );
}

function AuthCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-md rounded-xl border border-stone-200 bg-white p-6 shadow-sm">
      <h1 className="mb-6 text-2xl font-bold">{title}</h1>
      {children}
    </div>
  );
}
