import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { useLocation, useNavigate } from 'react-router';
import { z } from 'zod';
import { useLogin } from '../api/admin';
import { Spinner } from '../components/ui/Spinner';
import { buttonClass, cardClass, inputClass } from '../components/ui/styles';

const schema = z.object({ email: z.email('Enter a valid email'), password: z.string().min(1, 'Enter your password') });
type Values = z.infer<typeof schema>;

export function LoginPage() {
  const login = useLogin();
  const navigate = useNavigate();
  const from = (useLocation().state as { from?: string } | null)?.from ?? '/admin/forms';
  const { register, handleSubmit, formState } = useForm<Values>({ resolver: zodResolver(schema) });
  const submit = handleSubmit(async (values) => {
    try {
      await login.mutateAsync(values);
      navigate(from, { replace: true });
    } catch {
      // login.error renders the message
    }
  });
  const err = formState.errors;
  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <form onSubmit={submit} noValidate className={`${cardClass} w-full max-w-sm space-y-4`}>
        <h1 className="text-xl font-semibold">Sign in</h1>
        {login.error && (
          <p className="rounded-md bg-red-50 p-2 text-sm text-red-700" role="alert">
            {login.error.message}
          </p>
        )}
        <div>
          <label htmlFor="email" className="mb-1 block text-sm font-medium">
            Email
          </label>
          <input
            id="email"
            type="email"
            autoComplete="username"
            className={inputClass}
            aria-invalid={Boolean(err.email)}
            aria-describedby="email-err"
            {...register('email')}
          />
          <p id="email-err" className="mt-1 text-sm text-red-600">
            {err.email?.message}
          </p>
        </div>
        <div>
          <label htmlFor="password" className="mb-1 block text-sm font-medium">
            Password
          </label>
          <input
            id="password"
            type="password"
            autoComplete="current-password"
            className={inputClass}
            aria-invalid={Boolean(err.password)}
            aria-describedby="pw-err"
            {...register('password')}
          />
          <p id="pw-err" className="mt-1 text-sm text-red-600">
            {err.password?.message}
          </p>
        </div>
        <button type="submit" className={`${buttonClass.primary} w-full`} disabled={formState.isSubmitting}>
          {formState.isSubmitting && <Spinner />}
          {formState.isSubmitting ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </main>
  );
}
