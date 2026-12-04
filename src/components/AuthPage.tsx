
import { useState } from 'react';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
} from 'firebase/auth';
import { auth } from '../lib/firebase';

export function AuthPage() {
  const [isSignup, setIsSignup] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (isSignup) {
        await createUserWithEmailAndPassword(auth, email, password);
      } else {
        await signInWithEmailAndPassword(auth, email, password);
      }
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Something went wrong.';
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF8F3] flex items-center justify-center p-5">
      <div className="w-full max-w-md bg-white rounded-3xl border border-[#D9E6DC] p-8 shadow-sm">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-[#18241E]">
            DIETAI24
          </h1>
          <p className="text-sm text-[#52635A] mt-2">
            From Food Image to Complete Nutritional Analysis
          </p>
        </div>

        <h2 className="text-2xl font-semibold text-[#18241E] mb-2">
          {isSignup ? 'Create your account' : 'Welcome back'}
        </h2>

        <p className="text-sm text-[#52635A] mb-6">
          {isSignup
            ? 'Sign up to start your personal nutrition journey.'
            : 'Log in to access your personal nutrition dashboard.'}
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-2">
              Email address
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter your email"
              className="w-full rounded-xl border border-[#D9E6DC] p-3 outline-none focus:border-[#527A60]"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-2">
              Password
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 6 characters"
              className="w-full rounded-xl border border-[#D9E6DC] p-3 outline-none focus:border-[#527A60]"
            />
          </div>

          {error && (
            <p role="alert" className="text-sm text-red-600">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-[#315C43] text-white py-3 font-semibold hover:bg-[#254A35] disabled:opacity-60"
          >
            {loading
              ? 'Please wait...'
              : isSignup
                ? 'Create Account'
                : 'Log In'}
          </button>
        </form>

        <p className="text-center text-sm text-[#52635A] mt-6">
          {isSignup
            ? 'Already have an account?'
            : "Don't have an account?"}{' '}
          <button
            type="button"
            onClick={() => {
              setIsSignup(!isSignup);
              setError('');
            }}
            className="font-semibold text-[#315C43] hover:underline"
          >
            {isSignup ? 'Log In' : 'Sign Up'}
          </button>
        </p>
      </div>
    </div>
  );
}
