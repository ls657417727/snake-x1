import React, {
	useEffect,
	useState,
	useDeferredValue,
	useTransition,
} from 'react';
import type { JSX } from 'react';
import './Board.css';

// Type definitions
type Coord = [number, number]; // Represents a coordinate on the grid [row, col]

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

// Props interface for the Board component
interface BoardProps {
	rows: number; // Number of rows in the grid
	cols: number; // Number of columns in the grid
	snake: Coord[]; // Array of coordinates representing the snake's body
	food: Coord; // Coordinate of the food
	powerUp: PowerUp | null; // Current power-up on the board
	powerUpParticle: Coord | null; // Position for power-up particle effect
}

// Interface for particle effect
interface Particle {
	id: number; // Unique identifier for the particle
	x: number; // X coordinate
	y: number; // Y coordinate
	color: string; // Color of the particle
}

const Board: React.FC<BoardProps> = ({ rows, cols, snake, food, powerUp, powerUpParticle }) => {
	// State for particle effects with transitions
	const [particles, setParticles] = useState<Particle[]>([]);
	const [prevFood, setPrevFood] = useState<Coord>(food);
	const [prevPowerUpParticle, setPrevPowerUpParticle] = useState<Coord | null>(null);
	const [isPending, startTransition] = useTransition();

	// Deferred values for smooth rendering
	const deferredParticles = useDeferredValue(particles);
	const deferredSnake = useDeferredValue(snake);
	const deferredFood = useDeferredValue(food);
	const deferredPowerUp = useDeferredValue(powerUp);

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

	// Effect to create particles when power-up is collected
	useEffect(() => {
		if (powerUpParticle && (
			!prevPowerUpParticle || 
			powerUpParticle[0] !== prevPowerUpParticle[0] || 
			powerUpParticle[1] !== prevPowerUpParticle[1]
		)) {
			startTransition(() => {
				// Create 16 particles with vibrant colors for power-up effect
				const newParticles = Array.from({ length: 16 }, (_, i) => ({
					id: Date.now() + i,
					x: powerUpParticle[1] * 30 + 15, // Center of the cell
					y: powerUpParticle[0] * 30 + 15,
					color: `hsl(${Math.random() * 360}, 100%, 60%)`, // Vibrant HSL color
				}));
				setParticles(prev => [...prev, ...newParticles]);
				setPrevPowerUpParticle(powerUpParticle);
			});
		}
	}, [powerUpParticle, prevPowerUpParticle]);

	// Effect to clean up particles after animation
	useEffect(() => {
		const timer = setInterval(() => {
			startTransition(() => {
				setParticles(prev => prev.filter(p => Date.now() - p.id < 500));
			});
		}, 100);
		return () => clearInterval(timer);
	}, []);

	// Render the game board grid
	const renderBoard = () => {
		const cells: JSX.Element[] = [];

		// Create grid cells
		for (let i = 0; i < rows; i++) {
			for (let j = 0; j < cols; j++) {
				const isSnake = deferredSnake.some(([x, y]) => x === i && y === j);
				const isSnakeHead =
					deferredSnake[0][0] === i && deferredSnake[0][1] === j;
				const isFood = deferredFood[0] === i && deferredFood[1] === j;
				const isPowerUp =
					deferredPowerUp &&
					deferredPowerUp.position[0] === i &&
					deferredPowerUp.position[1] === j;

				const cellClasses = `cell ${isSnake ? 'snake-cell' : ''} ${
					isSnakeHead ? 'snake-head' : ''
				} ${isFood ? 'food-cell' : ''} ${isPowerUp ? 'power-up-cell' : ''}`;

				cells.push(
					<div
						key={`${i}-${j}`}
						className={cellClasses}
						style={isPowerUp && deferredPowerUp ? { backgroundColor: deferredPowerUp.color } : {}}
					>
						{isPowerUp && deferredPowerUp && (
							<span className='power-up-icon'>{deferredPowerUp.icon}</span>
						)}
					</div>
				);
			}
		}

		return cells;
	};

	return (
		<div
			className='game-board'
			style={{
				gridTemplateColumns: `repeat(${cols}, 30px)`,
				width: `${cols * 30}px`,
				height: `${rows * 30}px`,
			}}
		>
			{renderBoard()}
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
						borderRadius: '50%',
						transform: `translate(-50%, -50%) rotate(${
							Math.random() * 360
						}deg)`,
					}}
				/>
			))}
			{isPending && <div className='loading-indicator'>Loading...</div>}
		</div>
	);
};

export default Board;
