import {
	useState,
	useEffect,
	useCallback,
	useTransition,
	useDeferredValue,
	useOptimistic,
	useRef,
} from 'react';
import type { FC } from 'react';
import Board from './components/Board';
import GameMenu from './components/GameMenu';
import './App.css';

// Type definitions
type Coord = [number, number]; // Represents a coordinate on the grid [row, col]
type Difficulty = 'easy' | 'medium' | 'hard';

// Power-up types
type PowerUpType = 'speed' | 'slow' | 'wall' | 'invincible' | 'grow' | 'double';

// Power-up interface
interface PowerUp {
	type: PowerUpType;
	position: Coord;
	icon: string;
	color: string;
	name: string;
	description: string;
	duration: number; // in milliseconds, 0 for instant
}

// Active power-up effect
interface ActivePowerUp {
	type: PowerUpType;
	icon: string;
	name: string;
	description: string;
	duration: number;
	remainingTime: number;
	startTime: number;
}

// Game constants
const INITIAL_SNAKE: Coord[] = [[5, 5]]; // Starting position of the snake
const INITIAL_DIRECTION: Coord = [0, 1]; // Initial direction: moving right
const CELL_SIZE = 30; // Size of each cell in pixels

// Game speed settings for different difficulty levels (in milliseconds)
const DIFFICULTY_SPEEDS = {
	easy: 200,
	medium: 150,
	hard: 100,
};

// Power-up definitions
const POWER_UP_DEFINITIONS: Record<PowerUpType, Omit<PowerUp, 'position'>> = {
	speed: {
		type: 'speed',
		icon: '⚡',
		color: '#ffd700',
		name: '加速',
		description: '蛇的移动速度加快',
		duration: 5000,
	},
	slow: {
		type: 'slow',
		icon: '🐢',
		color: '#87ceeb',
		name: '减速',
		description: '蛇的移动速度减慢',
		duration: 5000,
	},
	wall: {
		type: 'wall',
		icon: '🧱',
		color: '#a0522d',
		name: '穿墙',
		description: '蛇可以穿过墙壁',
		duration: 5000,
	},
	invincible: {
		type: 'invincible',
		icon: '🛡️',
		color: '#9400d3',
		name: '无敌',
		description: '蛇不会撞到自己或墙壁',
		duration: 5000,
	},
	grow: {
		type: 'grow',
		icon: '📏',
		color: '#228b22',
		name: '变长',
		description: '蛇身体立即变长3节',
		duration: 0, // instant
	},
	double: {
		type: 'double',
		icon: '💰',
		color: '#ff69b4',
		name: '分数加倍',
		description: '吃食物得分翻倍',
		duration: 5000,
	},
};

const App: FC = () => {
	// Window size state for responsive grid
	const [windowWidth, setWindowWidth] = useState(window.innerWidth);
	const [windowHeight, setWindowHeight] = useState(window.innerHeight);
	const [isPending, startTransition] = useTransition();

	// Calculate grid dimensions based on window size
	const maxWidth = Math.min(windowWidth - 40, 800);
	const maxHeight = windowHeight - 200;
	const cols = Math.floor(maxWidth / CELL_SIZE);
	const rows = Math.floor(maxHeight / CELL_SIZE);

	// Generate random position not occupied by snake, food, or other power-ups
	const getRandomPosition = useCallback(
		(occupied: Coord[] = []): Coord => {
			let x, y;
			let attempts = 0;
			do {
				x = Math.floor(Math.random() * rows);
				y = Math.floor(Math.random() * cols);
				attempts++;
			} while (
				attempts < 100 &&
				occupied.some(([ox, oy]) => ox === x && oy === y)
			);
			return [x, y];
		},
		[rows, cols]
	);

	// Generate random food position
	const getRandomFood = useCallback((): Coord => {
		return getRandomPosition();
	}, [getRandomPosition]);

	// Generate random power-up
	const generateRandomPowerUp = useCallback(
		(occupied: Coord[] = []): PowerUp => {
			const types: PowerUpType[] = [
				'speed',
				'slow',
				'wall',
				'invincible',
				'grow',
				'double',
			];
			const randomType = types[Math.floor(Math.random() * types.length)];
			const definition = POWER_UP_DEFINITIONS[randomType];
			return {
				...definition,
				position: getRandomPosition(occupied),
			};
		},
		[getRandomPosition]
	);

	// Game state
	const [gameStarted, setGameStarted] = useState(false);
	const [difficulty, setDifficulty] = useState<Difficulty>('easy');
	const [snake, setSnake] = useState<Coord[]>(INITIAL_SNAKE);
	const [food, setFood] = useState<Coord>(getRandomFood);
	const [direction, setDirection] = useState<Coord>(INITIAL_DIRECTION);
	const [score, setScore] = useState<number>(0);
	const [gameOver, setGameOver] = useState<boolean>(false);
	const [isPaused, setIsPaused] = useState<boolean>(false);

	// Power-up state
	const [currentPowerUp, setCurrentPowerUp] = useState<PowerUp | null>(null);
	const [activePowerUps, setActivePowerUps] = useState<ActivePowerUp[]>([]);
	const [powerUpParticlePosition, setPowerUpParticlePosition] = useState<Coord | null>(null);

	// Refs to store latest state values for use in game loop (avoids closure issues)
	const activePowerUpsRef = useRef<ActivePowerUp[]>([]);
	const currentPowerUpRef = useRef<PowerUp | null>(null);
	const foodRef = useRef<Coord>(food);
	const scoreRef = useRef<number>(score);
	const highScoreRef = useRef<number>(0); // Initialized to 0, updated via useEffect later
	const directionRef = useRef<Coord>(direction);
	const difficultyRef = useRef<Difficulty>(difficulty);

	// Update refs whenever state changes
	useEffect(() => {
		activePowerUpsRef.current = activePowerUps;
	}, [activePowerUps]);

	useEffect(() => {
		currentPowerUpRef.current = currentPowerUp;
	}, [currentPowerUp]);

	useEffect(() => {
		foodRef.current = food;
	}, [food]);

	useEffect(() => {
		scoreRef.current = score;
	}, [score]);

	useEffect(() => {
		highScoreRef.current = highScore;
	}, [highScore]);

	useEffect(() => {
		directionRef.current = direction;
	}, [direction]);

	useEffect(() => {
		difficultyRef.current = difficulty;
	}, [difficulty]);

	// Helper function to check if a power-up type is active (using ref)
	const isPowerUpActive = (type: PowerUpType): boolean => {
		return activePowerUpsRef.current.some(p => p.type === type);
	};

	// Helper function to get current speed (using ref)
	const calculateCurrentSpeed = (): number => {
		const baseSpeed = DIFFICULTY_SPEEDS[difficultyRef.current];
		if (activePowerUpsRef.current.some(p => p.type === 'speed')) {
			return Math.floor(baseSpeed * 0.5);
		}
		if (activePowerUpsRef.current.some(p => p.type === 'slow')) {
			return Math.floor(baseSpeed * 1.5);
		}
		return baseSpeed;
	};

	// High score state with optimistic updates
	const [highScore] = useState(() => {
		const saved = localStorage.getItem('snakeHighScore');
		return saved ? parseInt(saved, 10) : 0;
	});
	const [optimisticScore, updateOptimisticScore] = useOptimistic(
		highScore,
		(state, newScore: number) => Math.max(state, newScore)
	);

	// Deferred values for smooth rendering
	const deferredScore = useDeferredValue(score);
	const deferredSnake = useDeferredValue(snake);
	const deferredFood = useDeferredValue(food);

	// Handle window resize with transition
	useEffect(() => {
		const handleResize = () => {
			startTransition(() => {
				setWindowWidth(window.innerWidth);
				setWindowHeight(window.innerHeight);
			});
		};
		window.addEventListener('resize', handleResize);
		return () => window.removeEventListener('resize', handleResize);
	}, []);

	// Handle keyboard input with transition
	const handleKeyDown = useCallback(
		(e: KeyboardEvent) => {
			if (e.key === 'p' || e.key === 'P') {
				startTransition(() => {
					setIsPaused(prev => !prev);
				});
				return;
			}

			if (isPaused) return;

			startTransition(() => {
				switch (e.key) {
					case 'ArrowUp':
						if (direction[0] === 0) setDirection([-1, 0]);
						break;
					case 'ArrowDown':
						if (direction[0] === 0) setDirection([1, 0]);
						break;
					case 'ArrowLeft':
						if (direction[1] === 0) setDirection([0, -1]);
						break;
					case 'ArrowRight':
						if (direction[1] === 0) setDirection([0, 1]);
						break;
				}
			});
		},
		[direction, isPaused]
	);

	// Reset game state with transition
	const resetGame = () => {
		startTransition(() => {
			setSnake([[Math.floor(rows / 2), Math.floor(cols / 2)]]);
			setDirection(INITIAL_DIRECTION);
			setFood(getRandomFood());
			setScore(0);
			setGameOver(false);
			setIsPaused(false);
			setCurrentPowerUp(null);
			setActivePowerUps([]);
			setPowerUpParticlePosition(null);
		});
	};

	// Start new game with selected difficulty
	const startGame = (selectedDifficulty: Difficulty) => {
		startTransition(() => {
			setDifficulty(selectedDifficulty);
			setGameStarted(true);
			resetGame();
		});
	};

	// Add keyboard event listener
	useEffect(() => {
		window.addEventListener('keydown', handleKeyDown);
		return () => window.removeEventListener('keydown', handleKeyDown);
	}, [handleKeyDown]);

	// Power-up generation interval
	useEffect(() => {
		if (gameOver || isPaused) return;

		const powerUpInterval = setInterval(() => {
			// 30% chance to generate a power-up if none exists
			if (!currentPowerUp && Math.random() < 0.3) {
				startTransition(() => {
					const occupiedPositions = [...snake, food];
					setCurrentPowerUp(generateRandomPowerUp(occupiedPositions));
				});
			}
		}, 3000); // Check every 3 seconds

		return () => clearInterval(powerUpInterval);
	}, [gameOver, isPaused, currentPowerUp, snake, food, generateRandomPowerUp]);

	// Power-up timeout (disappear after 10 seconds)
	useEffect(() => {
		if (!currentPowerUp || gameOver || isPaused) return;

		const timeout = setTimeout(() => {
			startTransition(() => {
				setCurrentPowerUp(null);
			});
		}, 10000);

		return () => clearTimeout(timeout);
	}, [currentPowerUp, gameOver, isPaused]);

	// Update active power-ups remaining time
	useEffect(() => {
		if (gameOver || isPaused || activePowerUps.length === 0) return;

		const updateInterval = setInterval(() => {
			startTransition(() => {
				setActivePowerUps(prev => {
					// Only update if there are active power-ups
					if (prev.length === 0) return prev;

					const updated = prev
						.map(p => ({
							...p,
							remainingTime: Math.max(0, p.remainingTime - 100),
						}))
						.filter(p => p.remainingTime > 0);

					// Check if anything actually changed
					if (updated.length === prev.length) {
						const hasChanges = updated.some((p, i) => 
							p.remainingTime !== prev[i].remainingTime
						);
						if (!hasChanges) return prev;
					}

					return updated;
				});
			});
		}, 100);

		return () => clearInterval(updateInterval);
	}, [gameOver, isPaused, activePowerUps.length]);

	// Main game loop with optimistic updates
	useEffect(() => {
		if (gameOver || isPaused) return;

		let timeoutId: NodeJS.Timeout;

		const gameStep = () => {
			setSnake(prev => {
				const [headX, headY] = prev[0];
				const [dx, dy] = directionRef.current;
				let newHeadX = headX + dx;
				let newHeadY = headY + dy;

				// Handle wall passing power-up (using ref)
				if (isPowerUpActive('wall')) {
					if (newHeadX < 0) newHeadX = rows - 1;
					if (newHeadX >= rows) newHeadX = 0;
					if (newHeadY < 0) newHeadY = cols - 1;
					if (newHeadY >= cols) newHeadY = 0;
				}

				const newHead: Coord = [newHeadX, newHeadY];

				const isOutOfBounds =
					!isPowerUpActive('invincible') &&
					!isPowerUpActive('wall') &&
					(newHead[0] < 0 ||
						newHead[1] < 0 ||
						newHead[0] >= rows ||
						newHead[1] >= cols);
				const hitsSelf =
					!isPowerUpActive('invincible') &&
					prev.some(([x, y]) => x === newHead[0] && y === newHead[1]);

				if (isOutOfBounds || hitsSelf) {
					startTransition(() => {
						setGameOver(true);
						if (scoreRef.current > highScoreRef.current) {
							updateOptimisticScore(scoreRef.current);
							localStorage.setItem('snakeHighScore', scoreRef.current.toString());
						}
					});
					return prev;
				}

				const newSnake = [newHead, ...prev];
				const currentFood = foodRef.current;
				const ateFood = newHead[0] === currentFood[0] && newHead[1] === currentFood[1];

				if (ateFood) {
					startTransition(() => {
						setFood(getRandomFood());
						const scoreMultiplier = isPowerUpActive('double') ? 2 : 1;
						setScore(prev => prev + scoreMultiplier);
					});
				} else {
					newSnake.pop();
				}

				// Check power-up collision (using ref)
				const currentPowerUpVal = currentPowerUpRef.current;
				if (currentPowerUpVal && newHead[0] === currentPowerUpVal.position[0] && newHead[1] === currentPowerUpVal.position[1]) {
					startTransition(() => {
						// Trigger particle effect
						setPowerUpParticlePosition([...newHead]);
						
						// Handle instant power-ups
						if (currentPowerUpVal.type === 'grow') {
							// Grow by 3 sections
							const tail = newSnake[newSnake.length - 1];
							for (let i = 0; i < 3; i++) {
								newSnake.push([...tail]);
							}
						} else {
							// Add to active power-ups
							const activePowerUp: ActivePowerUp = {
								type: currentPowerUpVal.type,
								icon: currentPowerUpVal.icon,
								name: currentPowerUpVal.name,
								description: currentPowerUpVal.description,
								duration: currentPowerUpVal.duration,
								remainingTime: currentPowerUpVal.duration,
								startTime: Date.now(),
							};
							setActivePowerUps(prev => {
								// Remove existing power-up of the same type
								const filtered = prev.filter(p => p.type !== currentPowerUpVal.type);
								return [...filtered, activePowerUp];
							});
						}

						// Clear current power-up
						setCurrentPowerUp(null);
					});
				}

				return newSnake;
			});

			// Schedule next step with current speed
			timeoutId = setTimeout(gameStep, calculateCurrentSpeed());
		};

		// Start the game loop
		timeoutId = setTimeout(gameStep, calculateCurrentSpeed());

		return () => {
			if (timeoutId) {
				clearTimeout(timeoutId);
			}
		};
	}, [
		gameOver,
		isPaused,
		rows,
		cols,
		getRandomFood,
		updateOptimisticScore,
	]);

	// Deferred values for smooth rendering (must be called before any conditional returns)
	const deferredPowerUp = useDeferredValue(currentPowerUp);
	const deferredActivePowerUps = useDeferredValue(activePowerUps);
	const deferredPowerUpParticle = useDeferredValue(powerUpParticlePosition);

	// Show game menu if game hasn't started
	if (!gameStarted) {
		return <GameMenu onStartGame={startGame} highScore={optimisticScore} />;
	}

	// Main game render
	return (
		<div className='game-container'>
			<div className='game-header'>
				<h2>Snake Game 🐍</h2>
				<div className='game-info'>
					<div className='score-display'>Score: {deferredScore}</div>
					<div className='high-score-display'>
						High Score: {optimisticScore}
					</div>
					<div className='difficulty-display'>Difficulty: {difficulty}</div>
				</div>
				{isPaused && <div className='pause-overlay'>PAUSED</div>}
				{isPending && <div className='loading-indicator'>Loading...</div>}
			</div>

			{gameOver ? (
				<div className='game-over'>
					<h3>Game Over 💀</h3>
					<p>Final Score: {deferredScore}</p>
					<div className='game-over-buttons'>
						<button onClick={resetGame}>Play Again</button>
						<button onClick={() => setGameStarted(false)}>Main Menu</button>
					</div>
				</div>
			) : (
				<div className='game-main-area'>
					{/* Power-up info panel on the left */}
					<div className='power-up-panel'>
						<h3>活跃道具</h3>
						{deferredActivePowerUps.length === 0 ? (
							<p className='no-power-ups'>暂无活跃道具</p>
						) : (
							<div className='power-up-list'>
								{deferredActivePowerUps.map(powerUp => (
									<div
										key={powerUp.type}
										className='power-up-item'
										style={{ borderColor: POWER_UP_DEFINITIONS[powerUp.type].color }}
									>
										<div className='power-up-icon'>{powerUp.icon}</div>
										<div className='power-up-details'>
											<div className='power-up-name'>{powerUp.name}</div>
											<div className='power-up-description'>
												{powerUp.description}
											</div>
											<div className='power-up-duration'>
												持续时间: {(powerUp.remainingTime / 1000).toFixed(1)}s
											</div>
											<div className='power-up-progress-bar'>
												<div
													className='power-up-progress'
													style={{
														width: `${(powerUp.remainingTime / powerUp.duration) * 100}%`,
														backgroundColor: POWER_UP_DEFINITIONS[powerUp.type].color,
													}}
												/>
											</div>
										</div>
									</div>
								))}
							</div>
						)}
					</div>

					<Board
						rows={rows}
						cols={cols}
						snake={deferredSnake}
						food={deferredFood}
						powerUp={deferredPowerUp}
						powerUpParticle={deferredPowerUpParticle}
					/>
				</div>
			)}
		</div>
	);
};

export default App;
