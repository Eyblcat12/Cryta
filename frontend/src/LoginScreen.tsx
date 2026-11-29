import { useState } from 'react';
import { ArrowRight, CheckCircle2, Eye, EyeOff, LockKeyhole, ShieldCheck } from 'lucide-react';
import { ApiError, api } from './api';
import type { AuthUser } from './types';

export function LoginScreen({ onLogin, notice }: { onLogin: (user: AuthUser) => void; notice?: string }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      onLogin(await api.login(email, password));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Không thể đăng nhập.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="login-page">
      <section className="login-card" aria-labelledby="login-title">
        <div className="login-brand">
          <span className="brand-mark" aria-hidden="true">
            <ShieldCheck size={20} />
          </span>
          <span>
            <strong>Crypta</strong>
            <small>Quản lý khóa &amp; chứng thư số</small>
          </span>
        </div>

        <div className="login-heading">
          <h1 id="login-title">Đăng nhập</h1>
          <p>Sử dụng tài khoản tổ chức để truy cập hệ thống.</p>
        </div>

        {notice && (
          <div className="inline-alert" role="status">
            <CheckCircle2 size={18} />
            <div>
              <strong>Đã đổi mật khẩu</strong>
              <p>{notice}</p>
            </div>
          </div>
        )}

        <form onSubmit={submit}>
          <label className="form-field">
            <span>Email công vụ</span>
            <input
              type="email"
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoFocus
              placeholder="ten@congty.com"
            />
          </label>

          <label className="form-field">
            <span>Mật khẩu</span>
            <div className="login-password-wrap">
              <input
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={6}
                placeholder="Nhập mật khẩu"
              />
              <button
                type="button"
                className="login-eye-btn"
                aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                onClick={() => setShowPassword((prev) => !prev)}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </label>

          {error && (
            <div className="login-error" role="alert">
              {error}
            </div>
          )}

          <button className="primary-button login-submit" disabled={busy}>
            {busy ? (
              'Đang xác thực…'
            ) : (
              <>
                Đăng nhập <ArrowRight size={17} />
              </>
            )}
          </button>
        </form>

        <p className="login-security">
          <LockKeyhole size={14} aria-hidden="true" />
          <span>Hệ thống quản lý khóa mã hóa &amp; chứng thư số</span>
        </p>
      </section>
    </main>
  );
}
