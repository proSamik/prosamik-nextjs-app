'use client';

import { useRef, useState, type ComponentType, type MouseEvent } from 'react';
import { getSiteStrings } from '@/lib/i18n/site-strings';
import { useSiteLocale } from '@/lib/i18n/use-site-locale';
import { Camera, Check, Coffee, Copy, Gamepad2, Headphones, Laptop, Mail, Music, RotateCw, Smartphone, X } from 'lucide-react';

// The address is stored reversed as char codes and only decoded after the challenge is solved.
const encoded = [109, 111, 99, 46, 108, 105, 97, 109, 103, 64, 99, 107, 105, 109, 97, 115, 46, 118, 101, 100];
const decodeEmail = () => String.fromCharCode(...[...encoded].reverse());

type Tile = { name: string; Icon: ComponentType<{ size?: number; strokeWidth?: number }> };

const tiles: Tile[] = [
    { name: 'laptop', Icon: Laptop },
    { name: 'phone', Icon: Smartphone },
    { name: 'camera', Icon: Camera },
    { name: 'coffee cup', Icon: Coffee },
    { name: 'headphones', Icon: Headphones },
    { name: 'game controller', Icon: Gamepad2 },
    { name: 'music note', Icon: Music },
];

// Humans need a moment to look at the grid; instant answers are treated as bots.
const MIN_SOLVE_MS = 1200;

function newChallenge() {
    const target = tiles[Math.floor(Math.random() * tiles.length)];
    const others = tiles.filter(t => t !== target);
    const targetCount = 2 + Math.floor(Math.random() * 3);
    const grid = Array.from({ length: 9 }, (_, i) =>
        i < targetCount ? target : others[Math.floor(Math.random() * others.length)],
    ).sort(() => Math.random() - 0.5);
    return { target, grid, shownAt: Date.now() };
}

type Step = 'checkbox' | 'checking' | 'grid' | 'solved';

export default function EmailLink({ className }: { className?: string }) {
    const dialog = useRef<HTMLDialogElement>(null);
    const t = getSiteStrings(useSiteLocale().locale).email;
    const tileName = (name: string) => t.tiles[name] ?? name;
    const [step, setStep] = useState<Step>('checkbox');
    const [challenge, setChallenge] = useState(newChallenge);
    const [selected, setSelected] = useState<number[]>([]);
    const [error, setError] = useState('');
    const [email, setEmail] = useState('');
    const [copied, setCopied] = useState(false);

    const open = () => {
        setStep('checkbox');
        setSelected([]);
        setError('');
        setEmail('');
        setCopied(false);
        dialog.current?.showModal();
    };

    const startCheck = (e: MouseEvent<HTMLButtonElement>) => {
        if (!e.isTrusted || step !== 'checkbox') return;
        setStep('checking');
        setTimeout(() => {
            setChallenge(newChallenge());
            setSelected([]);
            setStep('grid');
        }, 900);
    };

    const toggle = (i: number) => {
        setError('');
        setSelected(s => (s.includes(i) ? s.filter(x => x !== i) : [...s, i]));
    };

    const reshuffle = (message: string) => {
        setError(message);
        setChallenge(newChallenge());
        setSelected([]);
    };

    const verify = (e: MouseEvent<HTMLButtonElement>) => {
        if (!e.isTrusted) return;
        if (Date.now() - challenge.shownAt < MIN_SOLVE_MS) return reshuffle(t.tooFast);
        const answer = challenge.grid.flatMap((t, i) => (t === challenge.target ? [i] : []));
        const correct = answer.length === selected.length && answer.every(i => selected.includes(i));
        if (!correct) return reshuffle(t.notQuite);
        setEmail(decodeEmail());
        setStep('solved');
    };

    const copy = async () => {
        await navigator.clipboard.writeText(email);
        setCopied(true);
    };

    return (
        <>
            <button type="button" className={className} onClick={open}>
                {t.button}
            </button>
            <dialog
                ref={dialog}
                className="email-captcha"
                aria-labelledby="email-captcha-title"
                onClick={e => e.target === dialog.current && dialog.current?.close()}
            >
                <div className="email-captcha-panel">
                    <header>
                        <h3 id="email-captcha-title">{step === 'solved' ? t.solvedTitle : t.title}</h3>
                        <button type="button" className="email-captcha-close" aria-label={t.close} onClick={() => dialog.current?.close()}>
                            <X size={18} />
                        </button>
                    </header>

                    {(step === 'checkbox' || step === 'checking') && (
                        <>
                            <p>{t.intro}</p>
                            <button type="button" className="captcha-box" onClick={startCheck} disabled={step === 'checking'}>
                                <span className={`captcha-tick${step === 'checking' ? ' is-spinning' : ''}`} aria-hidden="true" />
                                {t.notRobot}
                            </button>
                        </>
                    )}

                    {step === 'grid' && (
                        <>
                            <div className="captcha-prompt">
                                {t.selectAll(tileName(challenge.target.name))[0]} <strong>{t.selectAll(tileName(challenge.target.name))[1]}</strong>
                            </div>
                            <div className="captcha-grid" role="group" aria-label={t.selectEvery(t.tiles[challenge.target.name] ?? challenge.target.name)}>
                                {challenge.grid.map(({ name, Icon }, i) => (
                                    <button
                                        key={`${challenge.shownAt}-${i}`}
                                        type="button"
                                        aria-label={t.tiles[name] ?? name}
                                        aria-pressed={selected.includes(i)}
                                        onClick={() => toggle(i)}
                                    >
                                        <Icon size={34} strokeWidth={1.5} />
                                        {selected.includes(i) && <span className="captcha-selected"><Check size={14} /></span>}
                                    </button>
                                ))}
                            </div>
                            <p className="captcha-error" role="status">{error}</p>
                            <div className="captcha-actions">
                                <button type="button" aria-label={t.newChallenge} onClick={() => reshuffle('')}>
                                    <RotateCw size={18} />
                                </button>
                                <button type="button" className="button button-primary" onClick={verify}>
                                    {t.verify}
                                </button>
                            </div>
                        </>
                    )}

                    {step === 'solved' && (
                        <>
                            <p className="captcha-email">{email}</p>
                            <div className="captcha-actions">
                                <button type="button" className="button button-secondary" onClick={copy}>
                                    {copied ? <Check size={16} /> : <Copy size={16} />} {copied ? t.copied : t.copy}
                                </button>
                                <a className="button button-primary" href={`mailto:${email}`}>
                                    <Mail size={16} /> {t.openMail}
                                </a>
                            </div>
                        </>
                    )}
                </div>
            </dialog>
        </>
    );
}
