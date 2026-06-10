import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const NAV = [
  { to: '/', label: 'Dashboard', icon: '▦' },
  { to: '/exams', label: 'Practice', icon: '◈' },
  { to: '/study', label: 'Study', icon: '◉' },
];

export default function Navbar() {
  const { isAdmin, logout } = useAuth();
  const loc = useLocation();
  if (loc.pathname.startsWith('/exam/')) return null;

  const links = isAdmin ? [...NAV, { to: '/admin', label: 'Admin', icon: '⚙' }] : NAV;

  return (
    <nav style={{
      background: 'var(--bg2)', borderBottom: '1px solid var(--border)',
      height: '52px', display: 'flex', alignItems: 'center',
      justifyContent: 'space-between', padding: '0 24px',
      position: 'sticky', top: 0, zIndex: 200,
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '28px' }}>
        <Link to="/" style={{ fontFamily: 'var(--mono)', fontWeight: 700, fontSize: '15px', color: 'var(--accent2)', letterSpacing: '-0.3px', display: 'flex', alignItems: 'center', gap: '7px' }}>
          <span style={{ color: 'var(--accent)', fontSize: '18px' }}>◈</span>
          GATE CSE
        </Link>
        <div style={{ display: 'flex', gap: '2px' }}>
          {links.map(l => {
            const active = l.to === '/' ? loc.pathname === '/' : loc.pathname.startsWith(l.to);
            return (
              <Link key={l.to} to={l.to} style={{
                display: 'flex', alignItems: 'center', gap: '6px',
                padding: '5px 12px', borderRadius: 'var(--radius-sm)',
                fontSize: '13px', fontWeight: active ? 600 : 400,
                color: active ? 'var(--text)' : 'var(--text2)',
                background: active ? 'var(--bg3)' : 'transparent',
                transition: 'all var(--transition)',
              }}>
                {l.label}
              </Link>
            );
          })}
        </div>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
        {isAdmin ? (
          <>
            <span style={{ fontSize: '12px', color: 'var(--text3)', fontFamily: 'var(--mono)' }}>admin</span>
            <button className="btn btn-ghost btn-sm" onClick={logout}>Sign out</button>
          </>
        ) : (
          <Link to="/login" className="btn btn-ghost btn-sm">Admin</Link>
        )}
      </div>
    </nav>
  );
}
