import {
	useState,
	useEffect,
	useCallback,
	useTransition,
	useDeferredValue,
	useOptimistic,
} from 'react';
import type { FC } from 'react';
import Board from './components/Board';
import GameMenu from './components/GameMenu';
import './App.css';

// Type definitions
type Coord = [number, number]; // Represents a coordinate on the grid [row, col]
type Difficulty = 'easy' | 'medium' | 'hard';
type ObstacleType = 'stone' | 'ice' | 'blackhole';

interface Obstacle {
	id: number;
	type: ObstacleType;
	coords: Coord[];
	createdAt: number;
	duration: number;
}

// Game constants
const INITIAL_SNAKE: Coord[] = [[5, 5]]; // Starting position of the snake
const INITIAL_DIRECTION: Coord = [0, 1]; // Initial direction: moving right
const CELL_SIZE = 30; // Size of each cell in pixels
const OBSTACLE_SPAWN_INTERVAL = 20000; // 20 seconds
const OBSTACLE_DURATION = 5000; // 5 seconds
const ICE_SPEED_MULTIPLIER = 0.5; // Half the normal speed (faster movement)

// Game speed settings for different difficulty levels (in milliseconds)
const DIFFICULTY_SPEEDS = {
	easy: 200,
	medium: 150,
	hard: 100,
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
	const [obstacles, setObstacles] = useState<Obstacle[]>([]);
	const [currentSpeed, setCurrentSpeed] = useState<number>(DIFFICULTY_SPEEDS.easy);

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

	// Check if a coordinate is occupied by snake, food, or existing obstacles
	const isCoordOccupied = useCallback(
		(coord: Coord, excludeObstacleId?: number): boolean => {
			const isSnake = snake.some(([x, y]) => x === coord[0] && y === coord[1]);
			const isFood = food[0] === coord[0] && food[1] === coord[1];
			const isObstacle = obstacles.some(
				obs =>
					obs.id !== excludeObstacleId &&
					obs.coords.some(([x, y]) => x === coord[0] && y === coord[1])
			);
			return isSnake || isFood || isObstacle;
		},
		[snake, food, obstacles]
	);

	// Generate random obstacle
	const generateRandomObstacle = useCallback((): Obstacle => {
		const types: ObstacleType[] = ['stone', 'ice', 'blackhole'];
		const type = types[Math.floor(Math.random() * types.length)];
		let coords: Coord[] = [];
		let attempts = 0;
		const maxAttempts = 100;

		while (attempts < maxAttempts) {
			attempts++;
			const startX = Math.floor(Math.random() * rows);
			const startY = Math.floor(Math.random() * cols);

			if (type === 'stone') {
				// Single point
				if (!isCoordOccupied([startX, startY])) {
					coords = [[startX, startY]];
					break;
				}
			} else if (type === 'ice') {
				// 2x2 or 3x3 area
				const size = Math.random() > 0.5 ? 2 : 3;
				let valid = true;
				const tempCoords: Coord[] = [];

				for (let i = 0; i < size && valid; i++) {
					for (let j = 0; j < size && valid; j++) {
						const x = startX + i;
						const y = startY + j;
						if (x >= rows || y >= cols || isCoordOccupied([x, y])) {
							valid = false;
						} else {
							tempCoords.push([x, y]);
						}
					}
				}

				if (valid) {
					coords = tempCoords;
					break;
				}
			} else if (type === 'blackhole') {
				// 2x2 square (4 points)
				let valid = true;
				const tempCoords: Coord[] = [];

				for (let i = 0; i < 2 && valid; i++) {
					for (let j = 0; j < 2 && valid; j++) {
						const x = startX + i;
						const y = startY + j;
						if (x >= rows || y >= cols || isCoordOccupied([x, y])) {
							valid = false;
						} else {
							tempCoords.push([x, y]);
						}
					}
				}

				if (valid) {
					coords = tempCoords;
					break;
				}
			}
		}

		return {
			id: Date.now() + Math.random(),
			type,
			coords,
			createdAt: Date.now(),
			duration: OBSTACLE_DURATION,
		};
	}, [rows, cols, isCoordOccupied]);

	// Reset game state with transition
	const resetGame = () => {
		startTransition(() => {
			setSnake([[Math.floor(rows / 2), Math.floor(cols / 2)]]);
			setDirection(INITIAL_DIRECTION);
			setFood(getRandomFood());
			setScore(0);
			setGameOver(false);
			setIsPaused(false);
			setObstacles([]);
			setCurrentSpeed(DIFFICULTY_SPEEDS[difficulty]);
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

	// Obstacle spawning timer - every 20 seconds
	useEffect(() => {
		if (!gameStarted || gameOver || isPaused) return;

		const spawnInterval = setInterval(() => {
			startTransition(() => {
				const newObstacle = generateRandomObstacle();
				if (newObstacle.coords.length > 0) {
					setObstacles(prev => [...prev, newObstacle]);
				}
			});
		}, OBSTACLE_SPAWN_INTERVAL);

		return () => clearInterval(spawnInterval);
	}, [gameStarted, gameOver, isPaused, generateRandomObstacle]);

	// Obstacle cleanup timer - remove expired obstacles
	useEffect(() => {
		if (!gameStarted) return;

		const cleanupInterval = setInterval(() => {
			startTransition(() => {
				const now = Date.now();
				setObstacles(prev =>
					prev.filter(obs => now - obs.createdAt < obs.duration)
				);
			});
		}, 100);

		return () => clearInterval(cleanupInterval);
	}, [gameStarted]);

	// Check if snake head is on ice and update speed
	useEffect(() => {
		if (!gameStarted || gameOver || isPaused) return;

		const snakeHead = snake[0];
		const onIce = obstacles.some(
			obs =>
				obs.type === 'ice' &&
				obs.coords.some(([x, y]) => x === snakeHead[0] && y === snakeHead[1])
		);

		const baseSpeed = DIFFICULTY_SPEEDS[difficulty];
		const newSpeed = onIce ? baseSpeed * ICE_SPEED_MULTIPLIER : baseSpeed;

		setCurrentSpeed(prevSpeed => {
			if (newSpeed !== prevSpeed) {
				return newSpeed;
			}
			return prevSpeed;
		});
	}, [gameStarted, gameOver, isPaused, snake, obstacles, difficulty]);

	// Main game loop
	useEffect(() => {
		if (gameOver || isPaused) return;

		const interval = setInterval(() => {
			setSnake(prevSnake => {
				const [headX, headY] = prevSnake[0];
				const [dx, dy] = direction;
				let newHead: Coord = [headX + dx, headY + dy];

				// Check for blackhole teleportation (current head position)
				const currentBlackhole = obstacles.find(
					obs =>
						obs.type === 'blackhole' &&
						obs.coords.some(([x, y]) => x === headX && y === headY)
				);

				if (currentBlackhole) {
					// Teleport to a random position
					let teleportAttempts = 0;
					const maxTeleportAttempts = 100;
					while (teleportAttempts < maxTeleportAttempts) {
						const randomX = Math.floor(Math.random() * rows);
						const randomY = Math.floor(Math.random() * cols);
						const randomPos: Coord = [randomX, randomY];

						// Check if position is valid (not occupied by other obstacles, snake body, or food)
						const isBlockedByObstacle = obstacles.some(
							obs =>
								obs.id !== currentBlackhole.id &&
								obs.coords.some(([x, y]) => x === randomX && y === randomY)
						);
						const isBlockedBySnake = prevSnake.some(
							([x, y]) => x === randomX && y === randomY
						);
						const isBlockedByFood =
							food[0] === randomX && food[1] === randomY;

						if (!isBlockedByObstacle && !isBlockedBySnake && !isBlockedByFood) {
							newHead = randomPos;
							break;
						}
						teleportAttempts++;
					}
				}

				// Check if newHead would hit a stone obstacle
				const hitsStone = obstacles.some(
					obs =>
						obs.type === 'stone' &&
						obs.coords.some(([x, y]) => x === newHead[0] && y === newHead[1])
				);

				const isOutOfBounds =
					newHead[0] < 0 ||
					newHead[1] < 0 ||
					newHead[0] >= rows ||
					newHead[1] >= cols;
				const hitsSelf = prevSnake.some(
					([x, y]) => x === newHead[0] && y === newHead[1]
				);

				if (isOutOfBounds || hitsSelf || hitsStone) {
					// Game over - schedule state updates outside of this updater
					setTimeout(() => {
						setGameOver(true);
						if (score > highScore) {
							updateOptimisticScore(score);
							localStorage.setItem('snakeHighScore', score.toString());
						}
					}, 0);
					return prevSnake;
				}

				const newSnake = [newHead, ...prevSnake];
				const ateFood = newHead[0] === food[0] && newHead[1] === food[1];

				if (ateFood) {
					// Schedule food and score updates outside of this updater
					setTimeout(() => {
						setFood(getRandomFood());
						setScore(prev => prev + 1);
					}, 0);
				} else {
					newSnake.pop();
				}

				return newSnake;
			});
		}, currentSpeed);

		return () => clearInterval(interval);
	}, [
		direction,
		food,
		gameOver,
		rows,
		cols,
		getRandomFood,
		score,
		highScore,
		isPaused,
		updateOptimisticScore,
		currentSpeed,
		obstacles,
	]);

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
				<Board
					rows={rows}
					cols={cols}
					snake={deferredSnake}
					food={deferredFood}
					obstacles={obstacles}
				/>
			)}
		</div>
	);
};

export default App;
