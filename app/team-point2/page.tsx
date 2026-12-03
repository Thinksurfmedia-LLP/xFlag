import Link from 'next/link';

import Header from '@/components/Header';
import Footer from '@/components/Footer';

export default function TeamPoint2() {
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



        <section className="team-point-section section-padding">
            <div className="container-fluid">
                <div className="text-center">
                    <h2><span>Winter 2026</span> Statistical Leaders</h2>
                </div>

                <div className="states-table-main">

                    <div className="table-wrap">
                        <h4>Passing</h4>
                        <table className="table states-table">
                            <thead>
                                <tr>
                                    <th>#</th>
                                    <th>NAME</th>
                                    <th>team</th>
                                    <th>LOCATION</th>
                                    <th>atts <a href="#"><img src="/assets/images/arrow-up-down.png" alt="" /></a></th>
                                    <th>comp <a href="#"><img src="/assets/images/arrow-up-down.png" alt="" /></a></th>
                                    <th>% <a href="#"><img src="/assets/images/arrow-up-down.png" alt="" /></a></th>
                                    <th>YDS <a href="#"><img src="/assets/images/arrow-up-down.png" alt="" /></a></th>
                                    <th>TD <a href="#"><img src="/assets/images/arrow-up-down.png" alt="" /></a></th>
                                    <th>PAT <a href="#"><img src="/assets/images/arrow-up-down.png" alt="" /></a></th>
                                    <th>INT <a href="#"><img src="/assets/images/arrow-up-down.png" alt="" /></a></th>
                                    <th>SACKS <a href="#"><img src="/assets/images/arrow-up-down.png" alt="" /></a></th>
                                    <th>RATING <a href="#"><img src="/assets/images/arrow-up-down.png" alt="" /></a></th>
                                </tr>
                            </thead> 
                            <tbody>
                                <tr>
                                    <td>1</td>
                                    <td><img src="/assets/images/t1.png" alt="" /> <a href="#">Mike Zimmerman(#56)</a></td>
                                    <td><img src="/assets/images/team1.png" alt="" /> <a href="#">GOAT</a></td>
                                    <td>Lincoln Thu</td>
                                    <td>12</td>
                                    <td>102</td>
                                    <td>10</td>
                                    <td>60</td>
                                    <td>-</td>
                                    <td>1</td>
                                    <td>114</td>
                                    <td>2</td>
                                    <td>52</td>
                                </tr>

                            </tbody>
                        </table>
                    </div>

                    <div className="table-wrap">
                        <h4>Receiving</h4>
                        <table className="table states-table">
                            <thead>
                                <tr>
                                    <th>#</th>
                                    <th>NAME</th>
                                    <th>team</th>
                                    <th>LOCATION</th>
                                    <th>atts <a href="#"><img src="/assets/images/arrow-up-down.png" alt="" /></a></th>
                                    <th>comp <a href="#"><img src="/assets/images/arrow-up-down.png" alt="" /></a></th>
                                    <th>% <a href="#"><img src="/assets/images/arrow-up-down.png" alt="" /></a></th>
                                    <th>YDS <a href="#"><img src="/assets/images/arrow-up-down.png" alt="" /></a></th>
                                    <th>TD <a href="#"><img src="/assets/images/arrow-up-down.png" alt="" /></a></th>
                                    <th>PAT <a href="#"><img src="/assets/images/arrow-up-down.png" alt="" /></a></th>
                                    <th>INT <a href="#"><img src="/assets/images/arrow-up-down.png" alt="" /></a></th>
                                    <th>SACKS <a href="#"><img src="/assets/images/arrow-up-down.png" alt="" /></a></th>
                                    <th>RATING <a href="#"><img src="/assets/images/arrow-up-down.png" alt="" /></a></th>
                                </tr>
                            </thead> 
                            <tbody>
                                <tr>
                                    <td>1</td>
                                    <td><img src="/assets/images/t1.png" alt="" /> <a href="#">Mike Zimmerman(#56)</a></td>
                                    <td><img src="/assets/images/team1.png" alt="" /> <a href="#">GOAT</a></td>
                                    <td>Lincoln Thu</td>
                                    <td>12</td>
                                    <td>102</td>
                                    <td>10</td>
                                    <td>60</td>
                                    <td>-</td>
                                    <td>1</td>
                                    <td>114</td>
                                    <td>2</td>
                                    <td>52</td>
                                </tr>

                            </tbody>
                        </table>
                    </div>

                    <div className="table-wrap">
                        <h4>Rushing</h4>
                        <table className="table states-table">
                            <thead>
                                <tr>
                                    <th>#</th>
                                    <th>NAME</th>
                                    <th>team</th>
                                    <th>LOCATION</th>
                                    <th>atts <a href="#"><img src="/assets/images/arrow-up-down.png" alt="" /></a></th>
                                    <th>comp <a href="#"><img src="/assets/images/arrow-up-down.png" alt="" /></a></th>
                                    <th>% <a href="#"><img src="/assets/images/arrow-up-down.png" alt="" /></a></th>
                                    <th>YDS <a href="#"><img src="/assets/images/arrow-up-down.png" alt="" /></a></th>
                                    <th>TD <a href="#"><img src="/assets/images/arrow-up-down.png" alt="" /></a></th>
                                    <th>PAT <a href="#"><img src="/assets/images/arrow-up-down.png" alt="" /></a></th>
                                    <th>INT <a href="#"><img src="/assets/images/arrow-up-down.png" alt="" /></a></th>
                                    <th>SACKS <a href="#"><img src="/assets/images/arrow-up-down.png" alt="" /></a></th>
                                    <th>RATING <a href="#"><img src="/assets/images/arrow-up-down.png" alt="" /></a></th>
                                </tr>
                            </thead> 
                            <tbody>
                                <tr>
                                    <td>1</td>
                                    <td><img src="/assets/images/t1.png" alt="" /> <a href="#">Mike Zimmerman(#56)</a></td>
                                    <td><img src="/assets/images/team1.png" alt="" /> <a href="#">GOAT</a></td>
                                    <td>Lincoln Thu</td>
                                    <td>12</td>
                                    <td>102</td>
                                    <td>10</td>
                                    <td>60</td>
                                    <td>-</td>
                                    <td>1</td>
                                    <td>114</td>
                                    <td>2</td>
                                    <td>52</td>
                                </tr>

                            </tbody>
                        </table>
                    </div>
                </div>


            </div>
        </section>
      <Footer />
    </div>
  );
}
