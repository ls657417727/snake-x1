import { useTranslation } from 'react-i18next';
import './LanguageSwitcher.css';

const LanguageSwitcher: React.FC = () => {
	const { i18n, t } = useTranslation();

	const changeLanguage = (lng: string) => {
		i18n.changeLanguage(lng);
	};

	return (
		<div className='language-switcher'>
			<button
				className={`lang-btn ${i18n.language === 'en' ? 'active' : ''}`}
				onClick={() => changeLanguage('en')}
			>
				{t('english')}
			</button>
			<button
				className={`lang-btn ${i18n.language === 'zh' ? 'active' : ''}`}
				onClick={() => changeLanguage('zh')}
			>
				{t('chinese')}
			</button>
		</div>
	);
};

export default LanguageSwitcher;
