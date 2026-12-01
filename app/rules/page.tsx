import type { Metadata } from 'next';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import InnerPageBanner from '@/components/InnerPageBanner';
import PageIntro from '@/components/PageIntro';
import RulesBrowser from '@/components/rules/RulesBrowser';
import { readPageData } from '@/lib/cms/pageStore';

// Saves revalidate instantly; this only bounds how long a DB-outage
// fallback render can stay cached.
export const revalidate = 300;

export async function generateMetadata(): Promise<Metadata> {
  const { seo } = await readPageData('rules');
  return { title: seo.metaTitle, description: seo.metaDescription };
}

export default async function Rules() {
  const { banner, intro, rulebooks: rulebooksSection, policies: policiesSection } = await readPageData('rules');
  const rulebooks = rulebooksSection.enabled ? rulebooksSection.rulebooks : [];
  const policies = policiesSection.enabled ? policiesSection.rulebooks : [];

  return (
    <>
    <style>{`
      .rules-download-btn {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        margin-top: 20px;
        padding: 10px 20px;
        background-color: #c8102e;
        color: #fff;
        border-radius: 6px;
        font-family: 'Inter', sans-serif;
        font-size: 14px;
        font-weight: 600;
        text-decoration: none;
        transition: background-color 0.2s ease;
      }
      .rules-download-btn:hover {
        background-color: #a00d24;
        color: #fff;
        text-decoration: none;
      }
      .rules-download-btn svg {
        flex-shrink: 0;
      }
      .rules-page-content .accordion .accordion-button {
        font-family: 'Inter', sans-serif;
        font-size: 18px;
        font-weight: 600;
        display: flex;
        align-items: center;
      }
      .rules-page-content .accordion .accordion-button::before {
        display: none !important;
      }
      .rules-page-content .accordion .accordion-button::after {
        margin-left: auto !important;
        margin-right: 0;
        flex-shrink: 0;
        order: 2;
      }
      .rules-page-content .accordion .accordion-button:hover,
      .rules-page-content .accordion .accordion-button:not(.collapsed) {
        background-color: #f33a26;
        color: #fff;
      }
      .rules-page-content .accordion .accordion-button:focus {
        box-shadow: none;
        outline: none;
      }
      .rules-page-content .accordion .accordion-button:focus-visible {
        outline: 3px solid #231f20;
        outline-offset: 2px;
        box-shadow: none;
      }
      .rules-section-heading {
        margin-bottom: 24px;
      }
      .rules-search {
        max-width: 560px;
      }
      .rules-search-label {
        position: absolute;
        width: 1px;
        height: 1px;
        margin: -1px;
        padding: 0;
        overflow: hidden;
        clip: rect(0, 0, 0, 0);
        white-space: nowrap;
        border: 0;
      }
      .rules-search-input {
        width: 100%;
        padding: 12px 16px;
        border: 2px solid #d9d9d9;
        border-radius: 6px;
        background: #fff;
        color: #171717;
        font-family: 'Inter', sans-serif;
        font-size: 16px;
        transition: border-color 0.2s ease, box-shadow 0.2s ease;
      }
      .rules-search-input::placeholder {
        color: #7a7a7a;
      }
      .rules-search-input:hover {
        border-color: #b3b3b3;
      }
      .rules-search-input:focus {
        outline: none;
        border-color: #c8102e;
        box-shadow: 0 0 0 3px rgba(200, 16, 46, 0.18);
      }
      .rules-search-status {
        margin: 12px 0 0;
        font-family: 'Inter', sans-serif;
        font-size: 14px;
        color: #555;
      }
      .rules-page-content mark.search-hit {
        background-color: #ffe27a;
        color: inherit;
        padding: 0 2px;
        border-radius: 3px;
      }
    `}</style>
    <div className="wrapper">
      <Header />
      <InnerPageBanner banner={banner} />
      <PageIntro intro={intro} />
      <RulesBrowser
        rulebooks={rulebooks}
        rulebooksHeading={rulebooksSection.heading}
        policies={policies}
        policiesHeading={policiesSection.heading}
      />
      <Footer />
    </div>
    </>
  );
}
