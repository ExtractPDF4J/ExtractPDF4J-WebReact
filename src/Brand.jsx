export default function Brand({ href = '#' }) {
  return <a href={href} aria-label="ExtractPDF4J home" style={{ display: 'inline-flex', alignItems: 'center', gap: 10, textDecoration: 'none', color: 'inherit' }}>
    <img src={import.meta.env.BASE_URL + 'brand/extractpdf4j-logo.png'} alt="" width="56" height="56" style={{ display: 'block', objectFit: 'contain' }} />
    <span style={{ fontWeight: 750, fontSize: 22, letterSpacing: '-0.5px' }}>ExtractPDF4J</span>
  </a>
}
