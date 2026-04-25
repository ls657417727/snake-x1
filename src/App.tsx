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

// Game constants
const INITIAL_SNAKE: Coord[] = [[5, 5]]; // Starting position of the snake
const INITIAL_DIRECTION: Coord = [0, 1]; // Initial direction: moving right
const CELL_SIZE = 30; // Size of each cell in pixels
const GAME_STATE_KEY = 'snakeGameState'; // LocalStorage key for game state
const CACHE_DEBOUNCE_MS = 500; // Debounce time for caching (500ms)

// Game speed settings for different difficulty levels (in milliseconds)
const DIFFICULTY_SPEEDS = {
	easy: 200,
	medium: 150,
	hard: 100,
};

// Interface for saved game state
interface SavedGameState {
	snake: Coord[];
	direction: Coord;
	food: Coord;
	score: number;
	difficulty: Difficulty;
	rows: number;
	cols: number;
	timestamp: number;
}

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

	// Generate random food position
	const getRandomFood = useCallback((): Coord => {
		const x = Math.floor(Math.random() * rows);
		const y = Math.floor(Math.random() * cols);
		return [x, y];
	}, [rows, cols]);

	// Game state
	const [gameStarted, setGameStarted] = useState(false);
	const [difficulty, setDifficulty] = useState<Difficulty>('easy');
	const [snake, setSnake] = useState<Coord[]>(INITIAL_SNAKE);
	const [food, setFood] = useState<Coord>(getRandomFood);
	const [direction, setDirection] = useState<Coord>(INITIAL_DIRECTION);
	const [score, setScore] = useState<number>(0);
	const [gameOver, setGameOver] = useState<boolean>(false);
	const [isPaused, setIsPaused] = useState<boolean>(false);

	// Refs for debounced caching
	const cacheTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
	const pendingStateRef = useRef<SavedGameState | null>(null);

	// Function to check if there's a saved game
	const getSavedGame = useCallback((): SavedGameState | null => {
		try {
			const saved = localStorage.getItem(GAME_STATE_KEY);
			if (saved) {
				return JSON.parse(saved);
			}
		} catch (e) {
			console.error('Failed to load saved game:', e);
		}
		return null;
	}, []);

	// Check for saved game on mount
	const [hasSavedGame, setHasSavedGame] = useState(false);
	useEffect(() => {
		const saved = getSavedGame();
		setHasSavedGame(!!saved);
	}, [getSavedGame]);

	// High score state with optimistic updates
	const [highScore] = useState(() => {
		const saved = localStorage.getItem('snakeHighScore');
		return saved ? parseInt(saved, 10) : 0;
	});
	const [optimisticScore, updateOptimisticScore] = useOptimistic(
		highScore,
		(state, newScore: number) => Math.max(state, newScore)
	);

	// Debounced function to save game state to localStorage
	const saveGameState = useCallback((state: SavedGameState) => {
		// Update pending state
		pendingStateRef.current = state;

		// Clear existing timeout
		if (cacheTimeoutRef.current) {
			clearTimeout(cacheTimeoutRef.current);
		}

		// Set new timeout for debounced save
		cacheTimeoutRef.current = setTimeout(() => {
			if (pendingStateRef.current) {
				try {
					localStorage.setItem(GAME_STATE_KEY, JSON.stringify(pendingStateRef.current));
					setHasSavedGame(true);
				} catch (e) {
					console.error('Failed to save game state:', e);
				}
				pendingStateRef.current = null;
			}
		}, CACHE_DEBOUNCE_MS);
	}, []);

	// Function to clear saved game
	const clearSavedGame = useCallback(() => {
		try {
			localStorage.removeItem(GAME_STATE_KEY);
			setHasSavedGame(false);
		} catch (e) {
			console.error('Failed to clear saved game:', e);
		}
		// Clear any pending cache operations
		if (cacheTimeoutRef.current) {
			clearTimeout(cacheTimeoutRef.current);
			cacheTimeoutRef.current = null;
		}
		pendingStateRef.current = null;
	}, []);

	// Function to restore saved game
	const restoreSavedGame = useCallback(() => {
		const saved = getSavedGame();
		if (saved) {
			startTransition(() => {
				setDifficulty(saved.difficulty);
				setSnake(saved.snake);
				setDirection(saved.direction);
				setFood(saved.food);
				setScore(saved.score);
				setGameStarted(true);
				setGameOver(false);
				setIsPaused(true); // Auto-pause when restoring
			});
		}
	}, [getSavedGame]);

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
			if (e.key === 'p' || e.key === 'P' || e.key === ' ') {
				if (!gameOver) {
					startTransition(() => {
						setIsPaused(prev => !prev);
					});
				}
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
		[direction, isPaused, gameOver]
	);

	// Reset game state with transition
	const resetGame = useCallback(() => {
		clearSavedGame();
		startTransition(() => {
			setSnake([[Math.floor(rows / 2), Math.floor(cols / 2)]]);
			setDirection(INITIAL_DIRECTION);
			setFood(getRandomFood());
			setScore(0);
			setGameOver(false);
			setIsPaused(false);
		});
	}, [rows, cols, getRandomFood, clearSavedGame]);

	// Start new game with selected difficulty
	const startGame = useCallback((selectedDifficulty: Difficulty) => {
		clearSavedGame();
		startTransition(() => {
			setDifficulty(selectedDifficulty);
			setGameStarted(true);
			setSnake([[Math.floor(rows / 2), Math.floor(cols / 2)]]);
			setDirection(INITIAL_DIRECTION);
			setFood(getRandomFood());
			setScore(0);
			setGameOver(false);
			setIsPaused(false);
		});
	}, [rows, cols, getRandomFood, clearSavedGame]);

	// Toggle pause state
	const togglePause = useCallback(() => {
		if (!gameOver) {
			startTransition(() => {
				setIsPaused(prev => !prev);
			});
		}
	}, [gameOver]);

	// Add keyboard event listener
	useEffect(() => {
		window.addEventListener('keydown', handleKeyDown);
		return () => window.removeEventListener('keydown', handleKeyDown);
	}, [handleKeyDown]);

	// Main game loop with optimistic updates
	useEffect(() => {
		if (gameOver || isPaused) return;

		const interval = setInterval(() => {
			setSnake(prev => {
				const [headX, headY] = prev[0];
				const [dx, dy] = direction;
				const newHead: Coord = [headX + dx, headY + dy];

				const isOutOfBounds =
					newHead[0] < 0 ||
					newHead[1] < 0 ||
					newHead[0] >= rows ||
					newHead[1] >= cols;
				const hitsSelf = prev.some(
					([x, y]) => x === newHead[0] && y === newHead[1]
				);

				if (isOutOfBounds || hitsSelf) {
					startTransition(() => {
						setGameOver(true);
						if (score > highScore) {
							updateOptimisticScore(score);
							localStorage.setItem('snakeHighScore', score.toString());
						}
					});
					clearSavedGame();
					return prev;
				}

				const newSnake = [newHead, ...prev];
				const ateFood = newHead[0] === food[0] && newHead[1] === food[1];
				let newFood = food;
				let newScore = score;

				if (ateFood) {
					newFood = getRandomFood();
					newScore = score + 1;
					startTransition(() => {
						setFood(newFood);
						setScore(newScore);
					});
				} else {
					newSnake.pop();
				}

				// Save game state with debounce
				saveGameState({
					snake: newSnake,
					direction: direction,
					food: newFood,
					score: newScore,
					difficulty: difficulty,
					rows: rows,
					cols: cols,
					timestamp: Date.now(),
				});

				return newSnake;
			});
		}, DIFFICULTY_SPEEDS[difficulty]);

		return () => clearInterval(interval);
	}, [
		direction,
		food,
		gameOver,
		rows,
		cols,
		getRandomFood,
		difficulty,
		score,
		highScore,
		isPaused,
		updateOptimisticScore,
		saveGameState,
		clearSavedGame,
	]);

	// Show game menu if game hasn't started
	if (!gameStarted) {
		return (
			<GameMenu
				onStartGame={startGame}
				onContinueGame={restoreSavedGame}
				hasSavedGame={hasSavedGame}
				highScore={optimisticScore}
			/>
		);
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
					{!gameOver && (
						<button
							className='pause-btn'
							onClick={togglePause}
							disabled={isPending}
						>
							{isPaused ? '▶ Resume' : '⏸ Pause'}
						</button>
					)}
				</div>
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
				<>
					<Board
						rows={rows}
						cols={cols}
						snake={deferredSnake}
						food={deferredFood}
					/>
					{isPaused && (
						<div className='pause-overlay'>
							<div className='pause-content'>
								<h3>PAUSED</h3>
								<p>Press P or Space to resume</p>
								<div className='pause-buttons'>
									<button onClick={togglePause}>Resume</button>
									<button onClick={resetGame}>Restart</button>
									<button onClick={() => setGameStarted(false)}>Main Menu</button>
								</div>
							</div>
						</div>
					)}
				</>
			)}
		</div>
	);
};

export default App;
