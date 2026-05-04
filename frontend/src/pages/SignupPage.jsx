// src/pages/SignupPage.jsx
// Registration form using Supabase Auth.

import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import { supabase } from '../config/supabase';

export default function SignupPage() {
  const navigate = useNavigate();
  const [fullName, setFullName]   = useState('');
  const [email, setEmail]         = useState('');
  const [password, setPassword]   = useState('');
  const [confirm, setConfirm]     = useState('');
  const [showPw, setShowPw]       = useState(false);
  const [loading, setLoading]     = useState(false);
  const [success, setSuccess]     = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (password !== confirm) { toast.error('Passwords do not match'); return; }
    if (password.length < 6)  { toast.error('Password must be at least 6 characters'); return; }

    if (!supabase) {
      toast.success('Demo mode — redirecting to dashboard');
      navigate('/dashboard');
      return;
    }

    setLoading(true);
    try {
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { full_name: fullName } },
      });
      if (error) throw error;
      setSuccess(true);
      toast.success('Account created! Check your email to confirm.');
    } catch (err) {
      toast.error(err.message || 'Signup failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{
      height: '100vh',
      background: 'var(--bg)',
      backgroundImage: `
        linear-gradient(rgba(255,255,255,0.018) 1px, transparent 1px),
        linear-gradient(90deg, rgba(255,255,255,0.018) 1px, transparent 1px)
      `,
      backgroundSize: '40px 40px',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: 20,
      overflowY: 'auto',
    }}>
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        style={{
          width: '100%',
          maxWidth: 400,
          background: 'var(--surf)',
          border: '1px solid var(--border)',
          borderRadius: 12,
          padding: '36px 32px',
        }}
      >
        {/* Logo */}
        <div style={{ textAlign: 'center', marginBottom: 28 }}>
          <Link to="/" style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <div style={{ width: 28, height: 28, background: 'var(--accent)', borderRadius: 6, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <span style={{ fontSize: 14, fontWeight: 900, color: '#0e0d0b', fontFamily: 'monospace' }}>G</span>
            </div>
            <span style={{ fontSize: 18, fontWeight: 700, color: 'var(--t1)', fontFamily: 'monospace' }}>TradeNova</span>
          </Link>
          <div style={{ fontSize: 12, color: 'var(--t2)' }}>Create your free account</div>
        </div>

        {/* Success state */}
        {success ? (
          <div style={{
            background: 'rgba(90,158,106,0.1)',
            border: '1px solid rgba(90,158,106,0.3)',
            borderRadius: 8,
            padding: 20,
            textAlign: 'center',
          }}>
            <div style={{ fontSize: 28, marginBottom: 12 }}>✉</div>
            <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--t1)', marginBottom: 8 }}>Check your email</div>
            <div style={{ fontSize: 13, color: 'var(--t2)', lineHeight: 1.6 }}>
              We've sent a confirmation link to <strong style={{ color: 'var(--t1)' }}>{email}</strong>.
              Click it to activate your account.
            </div>
            <Link
              to="/login"
              style={{
                display: 'inline-block',
                marginTop: 18,
                color: 'var(--accent)',
                textDecoration: 'none',
                fontSize: 13,
              }}
            >
              ← Back to login
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div>
              <label style={labelStyle}>Full name</label>
              <input
                type="text"
                value={fullName}
                onChange={e => setFullName(e.target.value)}
                required
                placeholder="Jane Smith"
                style={inputStyle}
                onFocus={e => e.currentTarget.style.borderColor = 'var(--accent)'}
                onBlur={e => e.currentTarget.style.borderColor = 'var(--border)'}
              />
            </div>

            <div>
              <label style={labelStyle}>Email</label>
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
                placeholder="you@example.com"
                style={inputStyle}
                onFocus={e => e.currentTarget.style.borderColor = 'var(--accent)'}
                onBlur={e => e.currentTarget.style.borderColor = 'var(--border)'}
              />
            </div>

            <div>
              <label style={labelStyle}>Password</label>
              <div style={{ position: 'relative' }}>
                <input
                  type={showPw ? 'text' : 'password'}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  required
                  placeholder="Min. 6 characters"
                  style={{ ...inputStyle, paddingRight: 40 }}
                  onFocus={e => e.currentTarget.style.borderColor = 'var(--accent)'}
                  onBlur={e => e.currentTarget.style.borderColor = 'var(--border)'}
                />
                <button
                  type="button"
                  onClick={() => setShowPw(p => !p)}
                  style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--t3)', fontSize: 11 }}
                >
                  {showPw ? 'hide' : 'show'}
                </button>
              </div>
            </div>

            <div>
              <label style={labelStyle}>Confirm password</label>
              <input
                type={showPw ? 'text' : 'password'}
                value={confirm}
                onChange={e => setConfirm(e.target.value)}
                required
                placeholder="••••••••"
                style={{
                  ...inputStyle,
                  borderColor: confirm && confirm !== password ? 'var(--red)' : 'var(--border)',
                }}
                onFocus={e => e.currentTarget.style.borderColor = confirm !== password ? 'var(--red)' : 'var(--accent)'}
                onBlur={e => e.currentTarget.style.borderColor = confirm && confirm !== password ? 'var(--red)' : 'var(--border)'}
              />
              {confirm && confirm !== password && (
                <div style={{ fontSize: 11, color: 'var(--red)', marginTop: 4 }}>Passwords do not match</div>
              )}
            </div>

            <button
              type="submit"
              disabled={loading}
              style={{
                width: '100%',
                background: loading ? 'var(--dim)' : 'var(--accent)',
                color: '#0e0d0b',
                border: 'none',
                borderRadius: 7,
                padding: '12px 0',
                fontSize: 14,
                fontWeight: 700,
                cursor: loading ? 'not-allowed' : 'pointer',
                marginTop: 4,
                transition: 'opacity 0.15s',
              }}
            >
              {loading ? 'Creating account…' : 'Create account'}
            </button>
          </form>
        )}

        {!success && (
          <div style={{ textAlign: 'center', marginTop: 22, fontSize: 13, color: 'var(--t2)' }}>
            Already have an account?{' '}
            <Link to="/login" style={{ color: 'var(--accent)', textDecoration: 'none', fontWeight: 500 }}>
              Sign in →
            </Link>
          </div>
        )}
      </motion.div>
    </div>
  );
}

const labelStyle = {
  display: 'block',
  fontSize: 11,
  color: 'var(--t3)',
  letterSpacing: 0.5,
  marginBottom: 5,
  textTransform: 'uppercase',
};

const inputStyle = {
  width: '100%',
  background: 'var(--card)',
  border: '1px solid var(--border)',
  borderRadius: 6,
  padding: '9px 12px',
  color: 'var(--t1)',
  fontSize: 13,
  outline: 'none',
  transition: 'border-color 0.15s',
};
