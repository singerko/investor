import React from 'react';
import { SingerLandLogo } from '../components/SingerLandLogo';
import { ExternalLink } from 'lucide-react';

export const About: React.FC = () => {
  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: 'calc(100vh - 140px)',
      padding: '32px 24px',
      textAlign: 'center',
      gap: 0,
    }}>

      {/* Logo */}
      <div style={{ marginBottom: 8 }}>
        <SingerLandLogo subtitle="investor" size="lg" />
      </div>

      {/* Verzia */}
      <p style={{
        fontSize: '0.85rem',
        color: 'var(--text-secondary)',
        margin: '0 0 32px 0',
      }}>
        verzia {__APP_VERSION__}
      </p>

      {/* Popis */}
      <p style={{
        fontSize: '0.95rem',
        color: 'var(--text-secondary)',
        lineHeight: 1.6,
        maxWidth: 320,
        margin: '0 0 32px 0',
      }}>
        Mobilná aplikácia na sledovanie investičného portfólia. Krypto, akcie, hotovosť — všetko na jednom mieste.
      </p>

      <div style={{
        width: '100%',
        maxWidth: 320,
        display: 'flex',
        flexDirection: 'column',
        gap: 12,
      }}>

        {/* Autor */}
        <div className="card" style={{ padding: '14px 18px', textAlign: 'left' }}>
          <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 4 }}>Autor</div>
          <div style={{ fontSize: '0.95rem', color: 'var(--text-primary)', fontWeight: 500 }}>
            © Martin (singer) Spevák
          </div>
        </div>

        {/* Licencia */}
        <div className="card" style={{ padding: '14px 18px', textAlign: 'left' }}>
          <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 4 }}>Licencia</div>
          <div style={{ fontSize: '0.95rem', color: 'var(--text-primary)', fontWeight: 500 }}>
            Open source — MIT License
          </div>
        </div>

        {/* Linky */}
        <a
          href="https://www.singerland.com"
          target="_blank"
          rel="noopener noreferrer"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '14px 18px',
            background: 'var(--surface-color)',
            border: '1px solid var(--border-color)',
            borderRadius: 'var(--radius)',
            color: 'var(--primary-color)',
            textDecoration: 'none',
            fontSize: '0.95rem',
            fontWeight: 500,
          }}
        >
          singerland.com
          <ExternalLink size={16} />
        </a>

        <a
          href="https://github.com/singerko/investor"
          target="_blank"
          rel="noopener noreferrer"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '14px 18px',
            background: 'var(--surface-color)',
            border: '1px solid var(--border-color)',
            borderRadius: 'var(--radius)',
            color: 'var(--primary-color)',
            textDecoration: 'none',
            fontSize: '0.95rem',
            fontWeight: 500,
          }}
        >
          github.com/singerko/investor
          <ExternalLink size={16} />
        </a>

      </div>
    </div>
  );
};
