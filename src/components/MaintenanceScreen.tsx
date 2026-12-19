'use client';

import React from 'react';
import { useStoreSettings } from '@/context/StoreSettingsContext';
import { STORE_CONFIG } from '@/data/products';
import { DEFAULT_SETTINGS } from '@/types/storeSettings';
import { InstagramIcon } from '@/components/InstagramIcon';
import styles from './MaintenanceScreen.module.css';

function BotanicalCorner({ className }: { className: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 220 220"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <path
        d="M12 18C52 38 92 78 124 134"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <path
        d="M44 40C42 22 54 10 68 12C68 28 58 40 44 40Z"
        stroke="currentColor"
        strokeWidth="1.2"
        fill="currentColor"
        fillOpacity="0.12"
      />
      <path
        d="M74 68C94 64 112 72 114 88C96 92 80 84 74 68Z"
        stroke="currentColor"
        strokeWidth="1.2"
        fill="currentColor"
        fillOpacity="0.12"
      />
      <path
        d="M62 66C44 68 30 80 34 94C50 96 64 84 62 66Z"
        stroke="currentColor"
        strokeWidth="1.2"
        fill="currentColor"
        fillOpacity="0.1"
      />
      <path
        d="M96 98C118 96 134 108 134 124C116 126 100 116 96 98Z"
        stroke="currentColor"
        strokeWidth="1.2"
        fill="currentColor"
        fillOpacity="0.12"
      />
      <circle cx="132" cy="144" r="4" stroke="currentColor" strokeWidth="1.2" />
      <circle cx="148" cy="128" r="3" stroke="currentColor" strokeWidth="1.2" />
      <path
        d="M14 68C38 88 58 118 68 154"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      <path
        d="M36 96C20 98 10 110 14 122C28 124 38 112 36 96Z"
        stroke="currentColor"
        strokeWidth="1.1"
        fill="currentColor"
        fillOpacity="0.1"
      />
    </svg>
  );
}

export function MaintenanceScreen() {
  const { settings } = useStoreSettings();

  const rawWhatsapp = (settings.whatsappNumber || STORE_CONFIG.whatsappNumber).replace(/\D/g, '');
  const whatsappHref = `https://wa.me/${rawWhatsapp}?text=${encodeURIComponent(
    'Olá! Vi que o site está em manutenção e gostaria de fazer um orçamento.'
  )}`;
  const instagramHref = settings.instagramUrl || STORE_CONFIG.instagramUrl;
  const message =
    settings.maintenance?.message?.trim() ||
    DEFAULT_SETTINGS.maintenance?.message ||
    'Estamos preparando novidades e melhorias para deixar nossa loja ainda mais especial. Voltamos em breve!';

  return (
    <main className={styles.wrapper}>
      <BotanicalCorner className={styles.botanicalTopLeft} />
      <BotanicalCorner className={styles.botanicalTopRight} />
      <BotanicalCorner className={styles.botanicalBottomLeft} />
      <BotanicalCorner className={styles.botanicalBottomRight} />

      <section className={styles.card} aria-label="Aviso de manutenção">
        <div className={styles.logoBox} aria-label="Wê Lembrancinhas">
          <span className={styles.logoScript}>Wê</span>
          <span className={styles.logoSerif}>Lembrancinhas</span>
        </div>

        <div className={styles.divider} />

        <h1 className={styles.title}>Site em Manutenção</h1>
        <p className={styles.message}>{message}</p>

        <div className={styles.actions}>
          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            className={styles.whatsappBtn}
          >
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
            </svg>
            Falar no WhatsApp
          </a>

          <a
            href={instagramHref}
            target="_blank"
            rel="noopener noreferrer"
            className={styles.instagramBtn}
          >
            <InstagramIcon size={18} />
            Seguir no Instagram
          </a>
        </div>
      </section>
    </main>
  );
}
