import Link from 'next/link';
import { readCmsData } from '@/lib/cms';
import ResultsTicker from './ResultsTicker';
import StoreAccountMenu from './store/StoreAccountMenu';
import { YOUTH_CATEGORY, scopeHref, youthSiteHref, type YouthScope } from '@/lib/youth';

// CMS links use "#" (or nothing) for "no page of its own".
const isRealHref = (href?: string) => Boolean(href && href !== '#');

const NATIONAL_TOURNAMENTS_PATH = '/national-tournaments';

// Store entry points stay hidden until launch (see lib/store/storeAccess.ts).
const STORE_PUBLIC = process.env.NEXT_PUBLIC_STORE_PUBLIC === 'true';

// `scope` is set on the youth site: internal links stay in the youth tree
// (or point at the main site for pages it does not have) and the "Youth"
// entry button is replaced by a label.
export default async function Header({ scope }: { scope?: YouthScope } = {}) {
  const cms = await readCmsData();
  const { logo1, logo2, navLinks, ctaButtons, socialLinks } = cms.header;
  const scoped = (path: string) => scopeHref(path, scope);
  // Main site only, and not twice if an admin already added a header button
  // pointing at the page.
  const showNationalButton = !scope && !ctaButtons.some(btn => btn.href.replace(/\/+$/, '') === NATIONAL_TOURNAMENTS_PATH);

  return (
    <header className="header">
      {/* On the youth site the ticker only shows youth results. */}
      <ResultsTicker category={scope ? YOUTH_CATEGORY : undefined} />
      <div className="top-header">
          <div className="container-fluid">
              <div className="row justify-content-between align-items-center">
                  <div className="col-auto logo">
                      <Link href={scoped('/')}>
                          <img src={logo1} alt="Logo" />
                          <img src={logo2} alt="Logo" />
                      </Link>
                      {scope && <span className="badge bg-danger text-uppercase youth-site-label">Youth</span>}
                  </div>

                  <div className="col right-area">
                      <div className="header-btn-col">
                          {/* Hardcoded (not CMS-driven) so it can't be removed or
                              broken by an admin editing the header content — this
                              is the entry point into the xflagfootball signup/
                              payment flow, not marketing copy. */}
                          <Link href={scoped('/signup')} className="btn btn-primary book-btn">
                              REGISTER NOW
                          </Link>
                          {showNationalButton && (
                            <Link href={NATIONAL_TOURNAMENTS_PATH} className="btn btn-primary book-btn">
                                NATIONAL TOURNAMENT
                            </Link>
                          )}
                          {/* Links to the youth site (youth subdomain when
                              NEXT_PUBLIC_YOUTH_SITE_URL is set, else /youth). */}
                          {!scope && (
                            <Link href={youthSiteHref()} className="btn btn-info-primary">
                                YOUTH
                            </Link>
                          )}
                          {ctaButtons.map(btn => (
                            <Link
                              key={btn.id}
                              href={scoped(btn.href)}
                              className={`btn ${btn.variant === 'info' ? 'btn-info-primary' : 'btn-primary book-btn'}`}
                            >
                              {btn.label}
                            </Link>
                          ))}
                          {!scope && STORE_PUBLIC && <StoreAccountMenu />}
                      </div>

                      {/* FOR MOBILE */}

                      <ul className="hdr-mob-area mob-social">
                          {socialLinks?.map(social => (
                            <li key={social.id}>
                              <Link href={social.url}>
                                <i className={social.iconClass}></i>
                              </Link>
                            </li>
                          ))}
                      </ul>

                      <ul className="hdr-mob-area">
                          <li><Link href="#" data-bs-toggle="modal" data-bs-target="#searchModal"><i className="fas fa-search"></i></Link></li>
                          {STORE_PUBLIC && <li><Link href="/store/orders" aria-label="My account"><i className="fas fa-user"></i></Link></li>}
                          <li>
                              <button className="navbar-toggler" type="button" data-bs-toggle="offcanvas" data-bs-target="#mobileMenu" aria-controls="mobileMenu">
                                  <i className="fa-solid fa-bars-staggered"></i>
                              </button>
                          </li>
                      </ul>
                  </div>
              </div>
          </div>
      </div>
      <div className="nav-area-main">
          <div className="container-fluid">
              <div className="row">
                  <nav className="navbar navbar-expand-lg">
                      {/* Desktop Menu */}
                      <div className="collapse navbar-collapse d-none d-lg-flex">
                          <ul className="navbar-nav">
                              {navLinks.map(link => (
                                link.dropdown.length > 0 ? (
                                  <li key={link.id} className="nav-item dropdown nav-item-has-dropdown">
                                      <span className="nav-link nav-link-no-click">
                                        {link.label}
                                      </span>
                                      <button
                                        type="button"
                                        className="dropdown-toggle dropdown-toggle-caret"
                                        data-bs-toggle="dropdown"
                                        aria-expanded="false"
                                        aria-label={`Toggle ${link.label} submenu`}
                                      ></button>
                                      <ul className="dropdown-menu">
                                          {link.dropdown.map(sub => (
                                            <li key={sub.id}>
                                              <Link className="dropdown-item" href={scoped(sub.href)}>{sub.label}</Link>
                                            </li>
                                          ))}
                                      </ul>
                                  </li>
                                ) : (
                                  <li key={link.id} className="nav-item">
                                    <Link className="nav-link" href={scoped(link.href)}>{link.label}</Link>
                                  </li>
                                )
                              ))}
                              {/* <li className="nav-item">
                                <Link className="nav-link" href="/signup">Sign Up</Link>
                              </li> */}
                          </ul>
                      </div>

                      {/* Mobile Offcanvas */}
                      <div className="offcanvas offcanvas-end d-lg-none" tabIndex={-1} id="mobileMenu">
                          <div className="offcanvas-header">
                              <div className="offcanvas-logo"><img src={logo2} alt="" /></div>
                              <button type="button" className="btn-close" data-bs-dismiss="offcanvas" aria-label="Close menu"></button>
                          </div>
                          <div className="offcanvas-body">
                              {/* No Bootstrap dropdowns in here: a tiny caret toggle was
                                  the only way to reach sub-links on a phone, and the
                                  parent label itself wasn't tappable. Every item is a
                                  plain link and sub-links are always listed under their
                                  parent. ScriptReinit closes the panel when a link is
                                  tapped (client-side navigation otherwise leaves it open
                                  over the new page) — not data-bs-dismiss, which makes
                                  Bootstrap preventDefault() the link's click. */}
                              <ul className="navbar-nav">
                                  {navLinks.map(link => (
                                    <li key={link.id} className="nav-item mobile-nav-item">
                                      {isRealHref(link.href) ? (
                                        <Link className="nav-link" href={scoped(link.href)}>{link.label}</Link>
                                      ) : (
                                        <span className="nav-link nav-link-no-click">{link.label}</span>
                                      )}
                                      {link.dropdown.length > 0 && (
                                        <ul className="mobile-submenu">
                                          {link.dropdown.map(sub => (
                                            <li key={sub.id}>
                                              <Link className="mobile-submenu-link" href={scoped(sub.href)}>{sub.label}</Link>
                                            </li>
                                          ))}
                                        </ul>
                                      )}
                                    </li>
                                  ))}
                                  {/* <li className="nav-item">
                                    <Link className="nav-link" href="/signup">Sign Up</Link>
                                  </li> */}
                              </ul>

                              <div className="header-btn-col for-mobile">
                                  <Link href={scoped('/signup')} className="btn btn-primary">REGISTER NOW</Link>
                                  {showNationalButton && <Link href={NATIONAL_TOURNAMENTS_PATH} className="btn btn-info-primary">NATIONAL TOURNAMENT</Link>}
                                  {!scope && <Link href={youthSiteHref()} className="btn btn-info-primary">YOUTH</Link>}
                                  {ctaButtons.map(btn => (
                                    <Link key={btn.id} href={scoped(btn.href)} className="btn btn-info-primary">{btn.label}</Link>
                                  ))}
                                  <Link href="#" data-bs-toggle="modal" data-bs-target="#comingSoonModal"><img src="/assets/images/mob-xflag-btn.png" alt="" /></Link>
                                  {!scope && STORE_PUBLIC && <StoreAccountMenu variant="mobile" />}
                              </div>

                              <div className="social">
                                  <h5>Follow Us on</h5>
                                  <ul>
                                      {socialLinks?.map(social => (
                                        <li key={social.id}>
                                          <Link href={social.url}>
                                            <i className={social.iconClass}></i>
                                          </Link>
                                        </li>
                                      ))}
                                  </ul>
                              </div>
                          </div>
                      </div>
                  </nav>

                  <div className="right-part">
                      <ul className="social-icon">
                          {socialLinks?.map(social => (
                            <li key={social.id}>
                              <Link href={social.url}>
                                <i className={social.iconClass}></i>
                              </Link>
                            </li>
                          ))}
                      </ul>

                      {/* <div className="search-bar">
                          <div className="input-group">
                              <input type="text" className="form-control" placeholder="Search..." aria-label="Search" aria-describedby="search-addon" />
                              <button className="" type="button" id="search-addon">
                                  <i className="fas fa-search"></i>
                              </button>
                          </div>
                      </div> */}

                      <div className="flagmag-button">
                          <Link href="#" data-bs-toggle="modal" data-bs-target="#comingSoonModal"><img src="/assets/images/flagmag-btn.png" alt="" /></Link>
                      </div>
                  </div>
              </div>
          </div>
      </div>
      {/* Coming Soon Modal */}
      <div className="modal fade" id="comingSoonModal" tabIndex={-1} aria-hidden="true">
        <div className="modal-dialog modal-dialog-centered">
          <div className="modal-content text-center" style={{ backgroundColor: '#231F20', color: '#fff', border: '2px solid #dc3545', borderRadius: '8px' }}>
            <div className="modal-header" style={{ borderBottom: 'none' }}>
              <button type="button" className="btn-close btn-close-white" data-bs-dismiss="modal" aria-label="Close"></button>
            </div>
            <div className="modal-body pb-5">
              <h2 style={{ color: '#dc3545', textTransform: 'uppercase', fontStyle: 'italic' }}>Coming Soon</h2>
              <p className="mt-3" style={{ fontSize: '18px' }}>XStats+ is currently under development. Stay tuned!</p>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
