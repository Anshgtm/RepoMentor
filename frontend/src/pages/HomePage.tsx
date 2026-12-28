import AnnouncementAndNavigation from "../sections/announcement-and-navigation/App.jsx"
import "../sections/announcement-and-navigation/style.css"
import AgenticRevenueHero from "../sections/agentic-revenue-hero/App.jsx"
import "../sections/agentic-revenue-hero/style.css"
import CustomerLogos from "../sections/customer-logos/App.jsx"
import "../sections/customer-logos/style.css"
import PlatformIntroduction from "../sections/platform-introduction/App.jsx"
import "../sections/platform-introduction/style.css"
import BuildPipeline from "../sections/build-pipeline/App.jsx"
import "../sections/build-pipeline/style.css"
import ConvertLeads from "../sections/convert-leads/App.jsx"
import "../sections/convert-leads/style.css"
import Footer from "../sections/footer/App.jsx"
import "../sections/footer/style.css"

export function HomePage() {
  return (
    <div style={{ background: "#fff", minHeight: "100vh", overflowX: "clip" }}>
      <div className="announcement-and-navigation-root"><AnnouncementAndNavigation /></div>
      <div className="agentic-revenue-hero-root"><AgenticRevenueHero /></div>
      <div className="customer-logos-root"><CustomerLogos /></div>
      <div className="platform-introduction-root"><PlatformIntroduction /></div>
      <div className="build-pipeline-root"><BuildPipeline /></div>
      <div className="convert-leads-root"><ConvertLeads /></div>
      <div className="footer-root"><Footer /></div>
    </div>
  )
}

export default HomePage
