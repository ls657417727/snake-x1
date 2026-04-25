import React, {
	useEffect,
	useState,
	useDeferredValue,
	useTransition,
	useMemo,
	memo,
} from 'react';
import type { JSX } from 'react';
import './Board.css';

// Type definitions
type Coord = [number, number]; // Represents a coordinate on the grid [row, col]

// Props interface for the Board component
interface BoardProps {
	rows: number; // Number of rows in the grid
	cols: number; // Number of columns in the grid
	snake: Coord[]; // Array of coordinates representing the snake's body
	food: Coord; // Coordinate of the food
}

// Interface for particle effect
interface Particle {
	id: number; // Unique identifier for the particle
	x: number; // X coordinate
	y: number; // Y coordinate
	color: string; // Color of the particle
}

// Memoized Cell component to prevent unnecessary re-renders
const Cell = memo(function Cell({
	isSnake,
	isSnakeHead,
	isFood,
}: {
	isSnake: boolean;
	isSnakeHead: boolean;
	isFood: boolean;
}) {
	let className = 'cell';
	if (isSnake) className += ' snake-cell';
	if (isSnakeHead) className += ' snake-head';
	if (isFood) className += ' food-cell';

	return <div className={className} />;
});

const Board: React.FC<BoardProps> = ({ rows, cols, snake, food }) => {
	// State for particle effects with transitions
	const [particles, setParticles] = useState<Particle[]>([]);
	const [prevFood, setPrevFood] = useState<Coord>(food);
	const [isPending, startTransition] = useTransition();

	// Deferred values for smooth rendering
	const deferredParticles = useDeferredValue(particles);
	const deferredSnake = useDeferredValue(snake);
	const deferredFood = useDeferredValue(food);

	// Effect to create particles when food is eaten
	useEffect(() => {
		if (food[0] !== prevFood[0] || food[1] !== prevFood[1]) {
			startTransition(() => {
				// Create 8 particles with random colors
				const newParticles = Array.from({ length: 8 }, (_, i) => ({
					id: Date.now() + i,
					x: prevFood[1] * 30 + 15, // Center of the cell
					y: prevFood[0] * 30 + 15,
					color: `hsl(${Math.random() * 360}, 100%, 50%)`, // Random HSL color
				}));
				setParticles(prev => [...prev, ...newParticles]);
				setPrevFood(food);
			});
		}
	}, [food, prevFood]);

	// Effect to clean up particles after animation
	useEffect(() => {
		const timer = setInterval(() => {
			startTransition(() => {
				setParticles(prev => prev.filter(p => Date.now() - p.id < 600));
			});
		}, 100);
		return () => clearInterval(timer);
	}, []);

	// Memoized snake positions lookup for O(1) lookups
	const snakePositions = useMemo(() => {
		const positions = new Set<string>();
		deferredSnake.forEach(([x, y]) => positions.add(`${x},${y}`));
		return positions;
	}, [deferredSnake]);

	// Memoized snake head position
	const snakeHead = useMemo(() => {
		return deferredSnake[0];
	}, [deferredSnake]);

	// Render the game board grid
	const renderBoard = useMemo(() => {
		const cells: JSX.Element[] = [];

		// Create grid cells
		for (let i = 0; i < rows; i++) {
			for (let j = 0; j < cols; j++) {
				const isSnake = snakePositions.has(`${i},${j}`);
				const isSnakeHead = snakeHead[0] === i && snakeHead[1] === j;
				const isFood = deferredFood[0] === i && deferredFood[1] === j;

				cells.push(
					<Cell
						key={`${i}-${j}`}
						isSnake={isSnake}
						isSnakeHead={isSnakeHead}
						isFood={isFood}
					/>
				);
			}
		}

		return cells;
	}, [rows, cols, snakePositions, snakeHead, deferredFood]);

	return (
		<div
			className='game-board'
			style={{
				gridTemplateColumns: `repeat(${cols}, 30px)`,
				width: `${cols * 30}px`,
				height: `${rows * 30}px`,
			}}
		>
			{renderBoard}
			{deferredParticles.map(particle => (
				<div
					key={particle.id}
					className='particle'
					style={{
						left: particle.x,
						top: particle.y,
						backgroundColor: particle.color,
						width: '8px',
						height: '8px',
					}}
				/>
			))}
			{isPending && <div className='loading-indicator'>Loading...</div>}
		</div>
	);
};

// Memoize the Board component to prevent unnecessary re-renders
export default memo(Board);
