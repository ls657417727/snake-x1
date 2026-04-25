import {
	useState,
	useEffect,
	useCallback,
	useRef,
	useDeferredValue,
	useOptimistic,
} from 'react';
import type { FC } from 'react';
import Board from './components/Board';
import GameMenu from './components/GameMenu';
import './App.css';

// Type definitions
type Coord = [number, number];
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
const INITIAL_SNAKE: Coord[] = [[5, 5]];
const INITIAL_DIRECTION: Coord = [0, 1];
const CELL_SIZE = 30;
const OBSTACLE_SPAWN_INTERVAL = 20000;
const OBSTACLE_DURATION = 5000;
const ICE_SPEED_MULTIPLIER = 0.5;

const DIFFICULTY_SPEEDS = {
	easy: 200,
	medium: 150,
	hard: 100,
};

const App: FC = () => {
	const [windowWidth, setWindowWidth] = useState(window.innerWidth);
	const [windowHeight, setWindowHeight] = useState(window.innerHeight);

	const maxWidth = Math.min(windowWidth - 40, 800);
	const maxHeight = windowHeight - 200;
	const cols = Math.floor(maxWidth / CELL_SIZE);
	const rows = Math.floor(maxHeight / CELL_SIZE);

	const [gameStarted, setGameStarted] = useState(false);
	const [difficulty, setDifficulty] = useState<Difficulty>('easy');
	const [snake, setSnake] = useState<Coord[]>(INITIAL_SNAKE);
	const [food, setFood] = useState<Coord>([5, 10]);
	const [score, setScore] = useState<number>(0);
	const [gameOver, setGameOver] = useState<boolean>(false);
	const [isPaused, setIsPaused] = useState<boolean>(false);
	const [obstacles, setObstacles] = useState<Obstacle[]>([]);

	const [highScore] = useState(() => {
		const saved = localStorage.getItem('snakeHighScore');
		return saved ? parseInt(saved, 10) : 0;
	});
	const [optimisticScore, updateOptimisticScore] = useOptimistic(
		highScore,
		(state, newScore: number) => Math.max(state, newScore)
	);

	const directionRef = useRef<Coord>(INITIAL_DIRECTION);
	const nextDirectionRef = useRef<Coord>(INITIAL_DIRECTION);
	const snakeRef = useRef<Coord[]>(INITIAL_SNAKE);
	const foodRef = useRef<Coord>([5, 10]);
	const scoreRef = useRef<number>(0);
	const obstaclesRef = useRef<Obstacle[]>([]);
	const currentSpeedRef = useRef<number>(DIFFICULTY_SPEEDS.easy);
	const gameOverRef = useRef<boolean>(false);
	const isPausedRef = useRef<boolean>(false);
	const gameLoopRef = useRef<number | null>(null);
	const rowsRef = useRef<number>(rows);
	const colsRef = useRef<number>(cols);
	const difficultyRef = useRef<Difficulty>('easy');
	const highScoreRef = useRef<number>(highScore);

	const deferredScore = useDeferredValue(score);
	const deferredSnake = useDeferredValue(snake);
	const deferredFood = useDeferredValue(food);

	useEffect(() => {
		rowsRef.current = rows;
		colsRef.current = cols;
	}, [rows, cols]);

	useEffect(() => {
		difficultyRef.current = difficulty;
	}, [difficulty]);

	useEffect(() => {
		highScoreRef.current = highScore;
	}, [highScore]);

	useEffect(() => {
		const handleResize = () => {
			setWindowWidth(window.innerWidth);
			setWindowHeight(window.innerHeight);
		};
		window.addEventListener('resize', handleResize);
		return () => window.removeEventListener('resize', handleResize);
	}, []);

	const handleKeyDown = useCallback((e: KeyboardEvent) => {
		if (e.key === 'p' || e.key === 'P') {
			setIsPaused(prev => {
				isPausedRef.current = !prev;
				return !prev;
			});
			return;
		}

		if (isPausedRef.current || gameOverRef.current) return;

		const [dx, dy] = nextDirectionRef.current;

		switch (e.key) {
			case 'ArrowUp':
				if (dx === 0) nextDirectionRef.current = [-1, 0];
				break;
			case 'ArrowDown':
				if (dx === 0) nextDirectionRef.current = [1, 0];
				break;
			case 'ArrowLeft':
				if (dy === 0) nextDirectionRef.current = [0, -1];
				break;
			case 'ArrowRight':
				if (dy === 0) nextDirectionRef.current = [0, 1];
				break;
		}
	}, []);

	useEffect(() => {
		window.addEventListener('keydown', handleKeyDown);
		return () => window.removeEventListener('keydown', handleKeyDown);
	}, [handleKeyDown]);

	const getRandomFood = useCallback((): Coord => {
		const r = rowsRef.current;
		const c = colsRef.current;
		let attempts = 0;
		const maxAttempts = 100;

		while (attempts < maxAttempts) {
			const x = Math.floor(Math.random() * r);
			const y = Math.floor(Math.random() * c);

			const isOnSnake = snakeRef.current.some(([sx, sy]) => sx === x && sy === y);
			const isOnObstacle = obstaclesRef.current.some(obs =>
				obs.coords.some(([ox, oy]) => ox === x && oy === y)
			);

			if (!isOnSnake && !isOnObstacle) {
				return [x, y];
			}
			attempts++;
		}

		return [Math.floor(Math.random() * r), Math.floor(Math.random() * c)];
	}, []);

	const isCoordOccupied = useCallback((coord: Coord, excludeObstacleId?: number): boolean => {
		const [x, y] = coord;
		const isSnake = snakeRef.current.some(([sx, sy]) => sx === x && sy === y);
		const isFood = foodRef.current[0] === x && foodRef.current[1] === y;
		const isObstacle = obstaclesRef.current.some(
			obs =>
				obs.id !== excludeObstacleId &&
				obs.coords.some(([ox, oy]) => ox === x && oy === y)
		);
		return isSnake || isFood || isObstacle;
	}, []);

	const generateRandomObstacle = useCallback((): Obstacle | null => {
		const types: ObstacleType[] = ['stone', 'ice', 'blackhole'];
		const type = types[Math.floor(Math.random() * types.length)];
		const r = rowsRef.current;
		const c = colsRef.current;

		let coords: Coord[] = [];
		let attempts = 0;
		const maxAttempts = 100;

		while (attempts < maxAttempts) {
			attempts++;
			const startX = Math.floor(Math.random() * r);
			const startY = Math.floor(Math.random() * c);

			if (type === 'stone') {
				if (!isCoordOccupied([startX, startY])) {
					coords = [[startX, startY]];
					break;
				}
			} else if (type === 'ice') {
				const size = Math.random() > 0.5 ? 2 : 3;
				let valid = true;
				const tempCoords: Coord[] = [];

				for (let i = 0; i < size && valid; i++) {
					for (let j = 0; j < size && valid; j++) {
						const x = startX + i;
						const y = startY + j;
						if (x >= r || y >= c || isCoordOccupied([x, y])) {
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
				let valid = true;
				const tempCoords: Coord[] = [];

				for (let i = 0; i < 2 && valid; i++) {
					for (let j = 0; j < 2 && valid; j++) {
						const x = startX + i;
						const y = startY + j;
						if (x >= r || y >= c || isCoordOccupied([x, y])) {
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

		if (coords.length === 0) return null;

		return {
			id: Date.now() + Math.random(),
			type,
			coords,
			createdAt: Date.now(),
			duration: OBSTACLE_DURATION,
		};
	}, [isCoordOccupied]);

	const runGameLoop = useCallback(() => {
		if (gameOverRef.current || isPausedRef.current) return;

		const r = rowsRef.current;
		const c = colsRef.current;

		directionRef.current = nextDirectionRef.current;
		const [dx, dy] = directionRef.current;

		const [headX, headY] = snakeRef.current[0];
		let newHead: Coord = [headX + dx, headY + dy];

		const currentBlackhole = obstaclesRef.current.find(
			obs =>
				obs.type === 'blackhole' &&
				obs.coords.some(([x, y]) => x === headX && y === headY)
		);

		if (currentBlackhole) {
			let teleportAttempts = 0;
			const maxTeleportAttempts = 100;
			while (teleportAttempts < maxTeleportAttempts) {
				const randomX = Math.floor(Math.random() * r);
				const randomY = Math.floor(Math.random() * c);
				const randomPos: Coord = [randomX, randomY];

				const isBlockedByObstacle = obstaclesRef.current.some(
					obs =>
						obs.id !== currentBlackhole.id &&
						obs.coords.some(([x, y]) => x === randomX && y === randomY)
				);
				const isBlockedBySnake = snakeRef.current.some(
					([x, y]) => x === randomX && y === randomY
				);
				const isBlockedByFood =
					foodRef.current[0] === randomX && foodRef.current[1] === randomY;

				if (!isBlockedByObstacle && !isBlockedBySnake && !isBlockedByFood) {
					newHead = randomPos;
					break;
				}
				teleportAttempts++;
			}
		}

		const hitsStone = obstaclesRef.current.some(
			obs =>
				obs.type === 'stone' &&
				obs.coords.some(([x, y]) => x === newHead[0] && y === newHead[1])
		);

		const isOutOfBounds =
			newHead[0] < 0 ||
			newHead[1] < 0 ||
			newHead[0] >= r ||
			newHead[1] >= c;

		const hitsSelf = snakeRef.current.some(
			([x, y]) => x === newHead[0] && y === newHead[1]
		);

		if (isOutOfBounds || hitsSelf || hitsStone) {
			gameOverRef.current = true;
			setGameOver(true);
			if (scoreRef.current > highScoreRef.current) {
				updateOptimisticScore(scoreRef.current);
				localStorage.setItem('snakeHighScore', scoreRef.current.toString());
			}
			return;
		}

		const newSnake = [newHead, ...snakeRef.current];
		const ateFood = newHead[0] === foodRef.current[0] && newHead[1] === foodRef.current[1];

		if (ateFood) {
			scoreRef.current += 1;
			setScore(scoreRef.current);
			foodRef.current = getRandomFood();
			setFood(foodRef.current);
		} else {
			newSnake.pop();
		}

		snakeRef.current = newSnake;
		setSnake([...newSnake]);

		const snakeHead = newSnake[0];
		const onIce = obstaclesRef.current.some(
			obs =>
				obs.type === 'ice' &&
				obs.coords.some(([x, y]) => x === snakeHead[0] && y === snakeHead[1])
		);

		const baseSpeed = DIFFICULTY_SPEEDS[difficultyRef.current];
		const newSpeed = onIce ? baseSpeed * ICE_SPEED_MULTIPLIER : baseSpeed;

		if (newSpeed !== currentSpeedRef.current) {
			currentSpeedRef.current = newSpeed;
		}
	}, [getRandomFood, updateOptimisticScore]);

	const startGameLoop = useCallback(() => {
		const loop = () => {
			runGameLoop();
			if (!gameOverRef.current) {
				gameLoopRef.current = window.setTimeout(loop, currentSpeedRef.current);
			}
		};
		gameLoopRef.current = window.setTimeout(loop, currentSpeedRef.current);
	}, [runGameLoop]);

	const stopGameLoop = useCallback(() => {
		if (gameLoopRef.current) {
			clearTimeout(gameLoopRef.current);
			gameLoopRef.current = null;
		}
	}, []);

	const resetGame = useCallback(() => {
		stopGameLoop();

		const centerX = Math.floor(rowsRef.current / 2);
		const centerY = Math.floor(colsRef.current / 2);

		directionRef.current = INITIAL_DIRECTION;
		nextDirectionRef.current = INITIAL_DIRECTION;
		snakeRef.current = [[centerX, centerY]];
		scoreRef.current = 0;
		gameOverRef.current = false;
		isPausedRef.current = false;
		obstaclesRef.current = [];
		currentSpeedRef.current = DIFFICULTY_SPEEDS[difficultyRef.current];

		setSnake([[centerX, centerY]]);
		setScore(0);
		setGameOver(false);
		setIsPaused(false);
		setObstacles([]);

		const initialFood: Coord = [
			Math.floor(Math.random() * rowsRef.current),
			Math.floor(Math.random() * colsRef.current)
		];
		foodRef.current = initialFood;
		setFood(initialFood);
	}, [stopGameLoop]);

	const startGame = useCallback((selectedDifficulty: Difficulty) => {
		difficultyRef.current = selectedDifficulty;
		currentSpeedRef.current = DIFFICULTY_SPEEDS[selectedDifficulty];
		setDifficulty(selectedDifficulty);
		setGameStarted(true);

		setTimeout(() => {
			resetGame();
			startGameLoop();
		}, 100);
	}, [resetGame, startGameLoop]);

	useEffect(() => {
		if (!gameStarted || gameOver || isPaused) return;

		const spawnInterval = setInterval(() => {
			const newObstacle = generateRandomObstacle();
			if (newObstacle) {
				obstaclesRef.current = [...obstaclesRef.current, newObstacle];
				setObstacles([...obstaclesRef.current]);
			}
		}, OBSTACLE_SPAWN_INTERVAL);

		return () => clearInterval(spawnInterval);
	}, [gameStarted, gameOver, isPaused, generateRandomObstacle]);

	useEffect(() => {
		if (!gameStarted) return;

		const cleanupInterval = setInterval(() => {
			const now = Date.now();
			const filtered = obstaclesRef.current.filter(
				obs => now - obs.createdAt < obs.duration
			);
			if (filtered.length !== obstaclesRef.current.length) {
				obstaclesRef.current = filtered;
				setObstacles([...filtered]);
			}
		}, 100);

		return () => clearInterval(cleanupInterval);
	}, [gameStarted]);

	useEffect(() => {
		if (gameStarted && !gameOver && !isPaused) {
			stopGameLoop();
			startGameLoop();
		} else if (gameOver || isPaused) {
			stopGameLoop();
		}

		return () => stopGameLoop();
	}, [gameStarted, gameOver, isPaused, stopGameLoop, startGameLoop]);

	if (!gameStarted) {
		return <GameMenu onStartGame={startGame} highScore={optimisticScore} />;
	}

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
			</div>

			{gameOver ? (
				<div className='game-over'>
					<h3>Game Over 💀</h3>
					<p>Final Score: {deferredScore}</p>
					<div className='game-over-buttons'>
						<button onClick={() => { resetGame(); startGameLoop(); }}>Play Again</button>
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
