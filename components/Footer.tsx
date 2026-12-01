import Link from 'next/link';
import { readCmsData } from '@/lib/cms';
import { scopeHref, type YouthScope } from '@/lib/youth';

export default async function Footer({ scope }: { scope?: YouthScope } = {}) {
  const cms = await readCmsData();
  const { logo, description, socialLinks, contactInfo, navColumns } = cms.footer;

  return (
    <>
      <footer>
          <div className="top-footer">
              <div className="container">
                  <div className="row gy-4">
                      <div className="col-xl-4">
                          <div className="logo-area">
                              <img src={logo} alt="" />
                              <p>{description}</p>
                              <ul className="social-icon">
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
                      <div className="col-xl-8">
                          <div className="row gy-4">
                              {navColumns.map(col => (
                                <div key={col.id} className="col-xl-3 col-6">
                                    <div className="nav-area">
                                        <h4>{col.title}</h4>
                                        <ul>
                                            {col.links.map(link => (
                                              <li key={link.id}>
                                                <Link href={scopeHref(link.href, scope)}>{link.label}</Link>
                                              </li>
                                            ))}
                                        </ul>
                                    </div>
                                </div>
                              ))}

                              {/* Contact column — dynamic */}
                              <div className="col-xl col-6 contact-column">
                                  <div className="nav-area contact">
                                      <h4>Contact</h4>
                                      <ul>
                                          <li><i className="fa-solid fa-phone"></i><Link href={`tel:${contactInfo?.phone}`}>{contactInfo?.phone}</Link></li>
                                          <li><i className="fa-solid fa-envelope"></i><Link href={`mailto:${contactInfo?.email}`}>{contactInfo?.email}</Link></li>
                                          {/* <li><i><i className="fa-solid fa-location-dot"></i></i> {contactInfo?.address}</li> */}
                                      </ul>
                                  </div>
                              </div>
                          </div>
                      </div>
                  </div>
              </div>
          </div>

          <div className="copyright-area">
              <div className="container">
                  <div className="row align-items-center justify-content-between">
                      <div className="col-md-auto">
                          <p>All Rights Reserved © {new Date().getFullYear()}</p>
                      </div>
                      <div className="col-md-auto">
                          <ul>
                              <li><Link href={scopeHref('/privacy-policy', scope)}>privacy policy</Link></li>
                              <li><Link href="#">terms &amp; conditions</Link></li>
                          </ul>
                      </div>
                  </div>
              </div>
          </div>
      </footer>

      {/* Search Modal */}
      <div className="modal fade search-modal-area" id="searchModal" tabIndex={-1} aria-hidden="true">
          <div className="modal-dialog">
              <div className="modal-content">
                  <div className="modal-header">
                      <h4 className="modal-title fs-5">Search</h4>
                      <button type="button" className="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
                  </div>
                  <div className="modal-body">
                      <div className="mob-search-bar">
                          <div className="input-group">
                              <input type="text" className="form-control" placeholder="Search..." aria-label="Search" aria-describedby="search-addon" />
                              <button className="btn btn-primary" type="button" id="search-addon">
                                  <i className="fas fa-search"></i>
                              </button>
                          </div>
                      </div>
                  </div>
              </div>
          </div>
      </div>
    </>
  );
}
