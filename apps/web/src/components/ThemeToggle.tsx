import { BsFillMoonFill, BsFillSunFill } from "react-icons/bs";
import { useTheme } from "../theme.tsx";

export function ThemeToggle() {
  const { isDark, toggle } = useTheme();
  return (
    <section className="toggle-container">
      <button
        type="button"
        className="dark-toggle"
        onClick={toggle}
        aria-pressed={isDark}
        aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
      >
        {isDark ? <BsFillMoonFill className="toggle-icon" /> : <BsFillSunFill className="toggle-icon" />}
      </button>
    </section>
  );
}
