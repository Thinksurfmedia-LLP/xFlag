import Link from 'next/link';

import Header from '@/components/Header';
import Footer from '@/components/Footer';

export default function TeamPoint3() {
  return (
    <div className="wrapper">
      <Header />
      <div className="breadcrumb-section">
            <div className="container">
                <ul>
                    <li><Link href="/">Home</Link></li>
                    <li>xstats</li>
                    <li> Point Table</li>
                </ul>
            </div>
        </div>


        <section className="inner-banner-section">
            <div className="image-area">
                <img src="/assets/images/about-banner.jpg" alt="" />
            </div>
            <div className="container">
                <h1>xstats</h1>
            </div>
        </section>



        <section className="team-point-section section-padding bg-light-gray">
            <div className="container-fluid">
                <div className="text-center">
                    <h2><span>Winter 2026</span> 4S Poway</h2>

                    <h3 className="design1"><a href="#">seasons Statistical Leaders <span>view</span></a></h3>
                </div>

                <div className="row g-2">
                    <div className="col-lg-6">
                        <div className="division-table-area">
                            <div className="table-wrap">
                                <h4>#DIVISION 1</h4>
                                <table className="table">
                                    <thead>
                                        <tr>
                                            <th>TEAM</th>
                                            <th>W-L</th>
                                            <th>%</th>
                                            <th>PF</th>
                                            <th>PA</th>
                                            <th>+/-</th>
                                        </tr>
                                    </thead> 
                                    <tbody>
                                        <tr>
                                            <td><img src="/assets/images/team1.png" alt="" /> DARKSIDE</td>
                                            <td>8-2</td>
                                            <td>99.10</td>
                                            <td>5</td>
                                            <td>4</td>
                                            <td>1</td>
                                        </tr>
                                        <tr>
                                            <td><img src="/assets/images/team2.png" alt="" /> DARKSIDE</td>
                                            <td>8-2</td>
                                            <td>99.10</td>
                                            <td>5</td>
                                            <td>4</td>
                                            <td>1</td>
                                        </tr>
                                        <tr>
                                            <td><img src="/assets/images/team1.png" alt="" /> DARKSIDE</td>
                                            <td>8-2</td>
                                            <td>99.10</td>
                                            <td>5</td>
                                            <td>4</td>
                                            <td>1</td>
                                        </tr>
                                        <tr>
                                            <td><img src="/assets/images/team2.png" alt="" /> DARKSIDE</td>
                                            <td>8-2</td>
                                            <td>99.10</td>
                                            <td>5</td>
                                            <td>4</td>
                                            <td>1</td>
                                        </tr>
                                        <tr>
                                            <td><img src="/assets/images/team1.png" alt="" /> DARKSIDE</td>
                                            <td>8-2</td>
                                            <td>99.10</td>
                                            <td>5</td>
                                            <td>4</td>
                                            <td>1</td>
                                        </tr>
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>

                    <div className="col-lg-6">
                        <div className="division-table-area">
                            <div className="table-wrap">
                                <h4>#DIVISION 1</h4>
                                <table className="table">
                                    <thead>
                                        <tr>
                                            <th>TEAM</th>
                                            <th>W-L</th>
                                            <th>%</th>
                                            <th>PF</th>
                                            <th>PA</th>
                                            <th>+/-</th>
                                        </tr>
                                    </thead> 
                                    <tbody>
                                        <tr>
                                            <td><img src="/assets/images/team1.png" alt="" /> DARKSIDE</td>
                                            <td>8-2</td>
                                            <td>99.10</td>
                                            <td>5</td>
                                            <td>4</td>
                                            <td>1</td>
                                        </tr>
                                        <tr>
                                            <td><img src="/assets/images/team2.png" alt="" /> DARKSIDE</td>
                                            <td>8-2</td>
                                            <td>99.10</td>
                                            <td>5</td>
                                            <td>4</td>
                                            <td>1</td>
                                        </tr>
                                        <tr>
                                            <td><img src="/assets/images/team1.png" alt="" /> DARKSIDE</td>
                                            <td>8-2</td>
                                            <td>99.10</td>
                                            <td>5</td>
                                            <td>4</td>
                                            <td>1</td>
                                        </tr>
                                        <tr>
                                            <td><img src="/assets/images/team2.png" alt="" /> DARKSIDE</td>
                                            <td>8-2</td>
                                            <td>99.10</td>
                                            <td>5</td>
                                            <td>4</td>
                                            <td>1</td>
                                        </tr>
                                        <tr>
                                            <td><img src="/assets/images/team1.png" alt="" /> DARKSIDE</td>
                                            <td>8-2</td>
                                            <td>99.10</td>
                                            <td>5</td>
                                            <td>4</td>
                                            <td>1</td>
                                        </tr>
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                </div>

            </div>
        </section>




        <section className="team-point-section section-padding game-table-section">
            <div className="container-fluid">
                <div className="text-center">
                    <h2>Games</h2>
                </div>

                <div className="row gx-2 gy-4">
                    <div className="col-lg-6">
                        <div className="division-table-area game-table">
                            <div className="table-wrap">
                                <h4>Week 5 - Sun, Oct 19, 2025</h4>
                                <table className="table">
                                    <thead>
                                        <tr>
                                            <th>Point</th>
                                            <th>team</th>
                                            <th></th>
                                            <th>Point</th>
                                            <th>team</th>
                                        </tr>
                                    </thead> 
                                    <tbody>
                                        <tr>
                                            <td>8-2</td>
                                            <td><img src="/assets/images/team1.png" alt="" /> DARKSIDE</td>
                                            <td><span className="vs">vs</span></td>
                                            <td>32</td>
                                            <td><img src="/assets/images/team1.png" alt="" /> DARKSIDE</td>
                                        </tr>

                                        <tr>
                                            <td>8-2</td>
                                            <td><img src="/assets/images/team1.png" alt="" /> DARKSIDE</td>
                                            <td><span className="vs">vs</span></td>
                                            <td>32</td>
                                            <td><img src="/assets/images/team1.png" alt="" /> DARKSIDE</td>
                                        </tr>

                                        <tr>
                                            <td>8-2</td>
                                            <td><img src="/assets/images/team1.png" alt="" /> DARKSIDE</td>
                                            <td><span className="vs">vs</span></td>
                                            <td>32</td>
                                            <td><img src="/assets/images/team1.png" alt="" /> DARKSIDE</td>
                                        </tr>

                                        <tr>
                                            <td>8-2</td>
                                            <td><img src="/assets/images/team1.png" alt="" /> DARKSIDE</td>
                                            <td><span className="vs">vs</span></td>
                                            <td>32</td>
                                            <td><img src="/assets/images/team1.png" alt="" /> DARKSIDE</td>
                                        </tr>

                                        <tr>
                                            <td>8-2</td>
                                            <td><img src="/assets/images/team1.png" alt="" /> DARKSIDE</td>
                                            <td><span className="vs">vs</span></td>
                                            <td>32</td>
                                            <td><img src="/assets/images/team1.png" alt="" /> DARKSIDE</td>
                                        </tr>

                                        <tr>
                                            <td>8-2</td>
                                            <td><img src="/assets/images/team1.png" alt="" /> DARKSIDE</td>
                                            <td><span className="vs">vs</span></td>
                                            <td>32</td>
                                            <td><img src="/assets/images/team1.png" alt="" /> DARKSIDE</td>
                                        </tr>

                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>

                    <div className="col-lg-6">
                        <div className="division-table-area game-table">
                            <div className="table-wrap">
                                <h4>Week 5 - Sun, Oct 19, 2025</h4>
                                <table className="table">
                                    <thead>
                                        <tr>
                                            <th>Point</th>
                                            <th>team</th>
                                            <th></th>
                                            <th>Point</th>
                                            <th>team</th>
                                        </tr>
                                    </thead> 
                                    <tbody>
                                        <tr>
                                            <td>8-2</td>
                                            <td><img src="/assets/images/team1.png" alt="" /> DARKSIDE</td>
                                            <td><span className="vs">vs</span></td>
                                            <td>32</td>
                                            <td><img src="/assets/images/team1.png" alt="" /> DARKSIDE</td>
                                        </tr>

                                        <tr>
                                            <td>8-2</td>
                                            <td><img src="/assets/images/team1.png" alt="" /> DARKSIDE</td>
                                            <td><span className="vs">vs</span></td>
                                            <td>32</td>
                                            <td><img src="/assets/images/team1.png" alt="" /> DARKSIDE</td>
                                        </tr>

                                        <tr>
                                            <td>8-2</td>
                                            <td><img src="/assets/images/team1.png" alt="" /> DARKSIDE</td>
                                            <td><span className="vs">vs</span></td>
                                            <td>32</td>
                                            <td><img src="/assets/images/team1.png" alt="" /> DARKSIDE</td>
                                        </tr>

                                        <tr>
                                            <td>8-2</td>
                                            <td><img src="/assets/images/team1.png" alt="" /> DARKSIDE</td>
                                            <td><span className="vs">vs</span></td>
                                            <td>32</td>
                                            <td><img src="/assets/images/team1.png" alt="" /> DARKSIDE</td>
                                        </tr>

                                        <tr>
                                            <td>8-2</td>
                                            <td><img src="/assets/images/team1.png" alt="" /> DARKSIDE</td>
                                            <td><span className="vs">vs</span></td>
                                            <td>32</td>
                                            <td><img src="/assets/images/team1.png" alt="" /> DARKSIDE</td>
                                        </tr>

                                        <tr>
                                            <td>8-2</td>
                                            <td><img src="/assets/images/team1.png" alt="" /> DARKSIDE</td>
                                            <td><span className="vs">vs</span></td>
                                            <td>32</td>
                                            <td><img src="/assets/images/team1.png" alt="" /> DARKSIDE</td>
                                        </tr>

                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                </div>

            </div>
        </section>
      <Footer />
    </div>
  );
}
