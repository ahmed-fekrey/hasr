import React, { useEffect, useState } from 'react';

/* ---------- tiny hash router ---------- */
function readPath() {
    const h = window.location.hash.replace(/^#/, '');
    return h || '/';
}

function usePath() {
    const [path, setPath] = useState(readPath);
    useEffect(() => {
        const on = () => setPath(readPath());
        window.addEventListener('hashchange', on);
        return () => window.removeEventListener('hashchange', on);
    }, []);
    return path;
}

export function useCurrentPath() {
    return usePath();
}

export function Routes({ children }: { children?: React.ReactNode }) {
    const path = usePath();
    const items = React.Children.toArray(children) as React.ReactElement<{ path: string; element: React.ReactNode }>[];
    const hit = items.find((c) => c.props.path === path) || items[0];
    return <>{hit ? hit.props.element : null}</>;
}

export function Route({ element }: { path: string; element: React.ReactNode }) {
    return <>{element}</>;
}

export function NavLink({ to, end, className, children }: { to: string; end?: boolean; className?: string; children?: React.ReactNode }) {
    const path = usePath();
    const active = end ? path === to : path === to || path.startsWith(to + '/');
    return (
        <a href={'#' + to} className={className} aria-current={active ? 'page' : undefined}>
            {children}
        </a>
    );
}

export function Link({ to, className, children, ...rest }: { to: string; className?: string; children?: React.ReactNode } & Record<string, unknown>) {
    return (
        <a href={'#' + to} className={className} {...rest}>
            {children}
        </a>
    );
}

/* ---------- page shell ---------- */
export function FileCard({ children, dir, lang }: { children?: React.ReactNode; dir?: string; lang?: string }) {
    return (
        <main className="file-card" dir={dir} lang={lang}>
            {children}
        </main>
    );
}

export function Header({ title, fact, intro }: { title: string; fact?: string; intro?: string }) {
    return (
        <header className="file-header">
            <h1 className="file-title">{title}</h1>
            {fact ? <p className="file-fact">{fact}</p> : null}
            {intro ? <p className="file-intro">{intro}</p> : null}
        </header>
    );
}

export function Caption({ children }: { children?: React.ReactNode }) {
    return <p className="file-caption">{children}</p>;
}

export function Callout({ title, tone, children }: { title?: string; tone?: string; children?: React.ReactNode }) {
    return (
        <aside className={'file-callout' + (tone ? ' is-' + tone : '')}>
            {title ? <b className="file-callout-title">{title}</b> : null}
            <div className="file-callout-body">{children}</div>
        </aside>
    );
}

export function Closing({ children }: { children?: React.ReactNode }) {
    return <p className="file-closing">{children}</p>;
}

function copyText(text: string) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text);
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-1000px';
    document.body.appendChild(ta);
    ta.select();
    try {
        document.execCommand('copy');
    } catch (e) {
        /* ignore */
    }
    ta.remove();
    return Promise.resolve();
}

export function CopyButton({ text, label }: { text: string; label: string }) {
    const [done, setDone] = useState(false);
    return (
        <button
            type="button"
            className="file-button is-compact"
            data-variant="secondary"
            onClick={() => {
                copyText(text).then(() => {
                    setDone(true);
                    window.setTimeout(() => setDone(false), 1800);
                });
            }}
        >
            <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false">
                <rect x="5.5" y="5.5" width="8" height="9" rx="1.6" fill="none" stroke="currentColor" strokeWidth="1.3" />
                <path d="M10.5 3.5H3.6A1.6 1.6 0 0 0 2 5.1v6.4" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
            </svg>
            <span>{done ? 'اتنسخ' : label}</span>
        </button>
    );
}

export function FileButton({ variant, onClick, children }: { variant?: string; onClick?: () => void; children?: React.ReactNode }) {
    return (
        <button type="button" className={'file-button' + (variant ? ' is-' + variant : '')} onClick={onClick}>
            {children}
        </button>
    );
}

/* ---------- local persistence ---------- */
export function useLocalState<T>(key: string, initial: T) {
    const [stored, setStoredState] = useState<T>(() => {
        const roomsOf = (v: any) => (v && Array.isArray(v.rooms) ? v.rooms.length : 0) + (v && Array.isArray(v.sup) ? v.sup.length : 0);
        let main: any = null;
        let bak: any = null;
        try {
            const raw = window.localStorage.getItem(key);
            if (raw) main = JSON.parse(raw);
        } catch (e) {
            /* ignore */
        }
        try {
            const raw = window.localStorage.getItem(key + '.bak');
            if (raw) bak = JSON.parse(raw);
        } catch (e) {
            /* ignore */
        }
        /* الشغل الأساسي لو موجود؛ ولو رجع فاضي أو بايظ، نرجّع النسخة الاحتياطية */
        if (main && roomsOf(main) > 0) return main as T;
        if (bak && roomsOf(bak) > 0) return bak as T;
        return (main || initial) as T;
    });
    const setStored = (value: T) => {
        setStoredState(value);
        try {
            window.localStorage.setItem(key + '.bak', JSON.stringify(value));
            window.localStorage.setItem(key, JSON.stringify(value));
        } catch (e) {
            /* ignore */
        }
    };
    return [stored, setStored, { ready: true }] as [T, (v: T) => void, { ready: boolean }];
}
