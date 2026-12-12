import Image from 'next/image';
import { ArrowUpRight, Download } from 'lucide-react';
import { SiAndroid, SiApple, SiGithub } from 'react-icons/si';
import type { ProjectProduct } from '@/data/projects';
import type { SiteStrings } from '@/lib/i18n/site-strings';

// The optional product block of a project story: download buttons in the hero, then features, screenshots,
// the architecture diagram and short install steps. Projects without `product` never render any of this.

type ProductStrings = SiteStrings['projects']['product'];

const buttonIcons = { mac: Download, testflight: SiApple, android: SiAndroid, github: SiGithub };

/** Screenshots sit in a row of equal height; this is that height in CSS pixels (see .product-shot-frame img). */
const SHOT_HEIGHT = 352;

export function ProductButtons({ product, label }: { product: ProjectProduct; label: string }) {
    return (
        <div className="product-buttons" role="group" aria-label={label}>
            {product.buttons.map((button, index) => {
                const Icon = buttonIcons[button.kind];
                return (
                    <a key={button.url} className={`button ${index === 0 ? 'button-primary' : 'button-secondary'}`} href={button.url} target="_blank" rel="noopener noreferrer">
                        <Icon aria-hidden="true" size={16} />
                        {button.label}
                    </a>
                );
            })}
        </div>
    );
}

export function ProjectProductBlock({ product, t }: { product: ProjectProduct; t: ProductStrings }) {
    return (
        <div className="product-block">
            <section className="product-section" aria-labelledby="what-it-does">
                <h2 id="what-it-does" className="product-heading">{t.features}</h2>
                <p className="product-tagline">{product.tagline}</p>
                <ul className="product-features">
                    {product.features.map((feature) => (
                        <li key={feature.title}><h3>{feature.title}</h3><p>{feature.text}</p></li>
                    ))}
                </ul>
            </section>

            <section className="product-section" aria-labelledby="screenshots">
                <h2 id="screenshots" className="product-heading">{t.screenshots}</h2>
                <div className="product-shots" role="region" aria-labelledby="screenshots" tabIndex={0}>
                    {product.screenshots.map((shot) => (
                        <figure key={shot.src}>
                            <div className="product-shot-frame">
                                <Image src={shot.src} alt={shot.alt} width={shot.width} height={shot.height} sizes={`${Math.round((SHOT_HEIGHT * shot.width) / shot.height)}px`} />
                            </div>
                            <figcaption>{shot.caption}</figcaption>
                        </figure>
                    ))}
                </div>
            </section>

            {product.diagram && (
                <section className="product-section" aria-labelledby="how-it-works">
                    <h2 id="how-it-works" className="product-heading">{t.how}</h2>
                    <figure className="product-diagram">
                        <a href={product.diagram.src} target="_blank" rel="noopener noreferrer">
                            <Image src={product.diagram.src} alt={product.diagram.alt} width={product.diagram.width} height={product.diagram.height} sizes="(max-width: 700px) 100vw, (max-width: 1440px) 92vw, 1328px" />
                        </a>
                        <figcaption>{product.diagram.caption} <a className="story-inline-link" href={product.diagram.src} target="_blank" rel="noopener noreferrer">{t.openDiagram}</a></figcaption>
                    </figure>
                </section>
            )}

            <section className="product-section product-install" aria-labelledby="install">
                <div>
                    <h2 id="install" className="product-heading">{t.install}</h2>
                    <ol className="product-steps">{product.install.map((step) => <li key={step}>{step}</li>)}</ol>
                    <a className="text-link" href={product.installUrl} target="_blank" rel="noopener noreferrer">{t.fullInstall} <ArrowUpRight size={16} /></a>
                </div>
                <div className="product-aside">
                    <h3>{t.requirements}</h3>
                    <ul className="product-list">{product.requirements.map((line) => <li key={line}>{line}</li>)}</ul>
                    <h3>{t.guides}</h3>
                    <ul className="product-guides">
                        {product.guides.map((guide) => (
                            <li key={guide.url}><a href={guide.url} target="_blank" rel="noopener noreferrer">{guide.label}<ArrowUpRight size={15} /></a></li>
                        ))}
                    </ul>
                </div>
            </section>
        </div>
    );
}
