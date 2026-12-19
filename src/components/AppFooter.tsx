const APP_VERSION = "1.0.0";

export default function AppFooter() {
  const year = new Date().getFullYear();

  return (
    <footer className="max-w-2xl mx-auto w-full px-4 py-4 text-center text-xs text-gray-400">
      <p>© {year} Data Teknologi Informasi RSUD Pasar Rebo</p>
      <p className="mt-1">Versi {APP_VERSION}</p>
    </footer>
  );
}
