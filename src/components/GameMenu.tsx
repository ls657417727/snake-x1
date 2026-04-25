import React, { useTransition, useDeferredValue, memo } from 'react';
import { useTranslation } from 'react-i18next';
import './GameMenu.css';

interface GameMenuProps {
	onStartGame: (difficulty: 'easy' | 'medium' | 'hard') => void;
	highScore: number;
}

const GameMenu: React.FC<GameMenuProps> = ({ onStartGame, highScore }) => {
	const { t } = useTranslation();
	const [isPending, startTransition] = useTransition();
	const deferredHighScore = useDeferredValue(highScore);

	const handleStartGame = (difficulty: 'easy' | 'medium' | 'hard') => {
		startTransition(() => {
			onStartGame(difficulty);
		});
	};

	return (
		<div className='game-menu'>
			<h1>{t('gameTitle')}</h1>

			<div className='menu-content'>
				<div className='difficulty-section'>
					<h2>{t('selectDifficulty')}</h2>
					<div className='difficulty-buttons'>
						<button
							onClick={() => handleStartGame('easy')}
							className='difficulty-btn easy'
							disabled={isPending}
						>
							{t('easy')}
							<span className='speed-info'>{t('speedInfo', { speed: '200' })}</span>
						</button>
						<button
							onClick={() => handleStartGame('medium')}
							className='difficulty-btn medium'
							disabled={isPending}
						>
							{t('medium')}
							<span className='speed-info'>{t('speedInfo', { speed: '150' })}</span>
						</button>
						<button
							onClick={() => handleStartGame('hard')}
							className='difficulty-btn hard'
							disabled={isPending}
						>
							{t('hard')}
							<span className='speed-info'>{t('speedInfo', { speed: '100' })}</span>
						</button>
					</div>
				</div>

				<div className='controls-section'>
					<h2>{t('controls')}</h2>
					<div className='controls-info'>
						<div className='control-item'>
							<span className='key'>↑</span>
							<span className='description'>{t('moveUp')}</span>
						</div>
						<div className='control-item'>
							<span className='key'>↓</span>
							<span className='description'>{t('moveDown')}</span>
						</div>
						<div className='control-item'>
							<span className='key'>←</span>
							<span className='description'>{t('moveLeft')}</span>
						</div>
						<div className='control-item'>
							<span className='key'>→</span>
							<span className='description'>{t('moveRight')}</span>
						</div>
						<div className='control-item'>
							<span className='key'>P</span>
							<span className='description'>{t('pauseGame')}</span>
						</div>
					</div>
				</div>

				<div className='high-score'>
					<h2>{t('highScore')}</h2>
					<div className='score'>{deferredHighScore}</div>
				</div>
			</div>
			{isPending && <div className='loading-indicator'>{t('loading')}</div>}
		</div>
	);
};

export default memo(GameMenu);
