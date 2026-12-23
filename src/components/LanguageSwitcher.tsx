import { useI18n } from "../i18n/I18nProvider.tsx";
import { isLanguage } from "../i18n/core.ts";

export function LanguageSwitcher() {
  const { language, setLanguage, t } = useI18n();
  return (
    <label className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-[#302722]">
      <span className="sr-only">{t("Dil")}</span>
      <select
        value={language}
        onChange={(event) => {
          if (isLanguage(event.target.value)) setLanguage(event.target.value);
        }}
        title="Türkçe / English / Deutsch"
        className="min-h-11 w-14 rounded-xs border border-[#302722]/20 bg-[#F6F2EB] px-1.5 text-xs cursor-pointer focus-visible:outline-2 focus-visible:outline-[#762F40]"
      >
        <option value="tr" lang="tr">
          TR
        </option>
        <option value="en" lang="en">
          EN
        </option>
        <option value="de" lang="de">
          DE
        </option>
      </select>
    </label>
  );
}
