import { useEffect, useRef } from 'react';
import '../styles/dice.css';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  opacity: number;
  color: string;
  type: 'coin' | 'chip' | 'card' | 'dart' | 'star' | 'sparkle';
  rotation: number;
  rotationSpeed: number;
}

interface GeometricShape {
  x: number;
  y: number;
  size: number;
  rotation: number;
  rotationSpeed: number;
  opacity: number;
  type: 'triangle' | 'square' | 'circle' | 'hexagon' | 'diamond' | 'spade' | 'heart' | 'club' | 'dartboard';
}

interface WinningEffect {
  x: number;
  y: number;
  size: number;
  opacity: number;
  life: number;
  maxLife: number;
  type: 'burst' | 'ripple' | 'confetti';
}

export default function AnimatedBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const particlesRef = useRef<Particle[]>([]);
  const shapesRef = useRef<GeometricShape[]>([]);
  const winningEffectsRef = useRef<WinningEffect[]>([]);
  const animationRef = useRef<number>();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Set canvas size
    const resizeCanvas = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };

    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);

    // Initialize particles with gambling themes
    const initParticles = () => {
      const particles: Particle[] = [];
      const colors = ['#FFD700', '#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FFEAA7', '#DDA0DD', '#98D8C8'];
      
      for (let i = 0; i < 15; i++) {
        const types: Particle['type'][] = ['coin', 'chip', 'card', 'dart', 'star', 'sparkle'];
        const type = types[Math.floor(Math.random() * types.length)];
        
        // Increase size for cards significantly
        let size = Math.random() * 4 + 2;
        let vx = (Math.random() - 0.5) * 0.8;
        let vy = (Math.random() - 0.5) * 0.8;
        let rotationSpeed = (Math.random() - 0.5) * 0.1;
        
        if (type === 'card') {
          size = Math.random() * 40 + 30; // Much larger for cards
          vx = (Math.random() - 0.5) * 2.0; // Faster horizontal movement
          vy = (Math.random() - 0.5) * 2.0; // Faster vertical movement
          rotationSpeed = (Math.random() - 0.5) * 0.02; // Much slower rotation
        } else if (type === 'chip') {
          size = Math.random() * 8 + 6; // Larger for chips
        } else if (type === 'dart') {
          size = Math.random() * 6 + 4; // Medium size for darts
        }
        
        particles.push({
          x: Math.random() * canvas.width,
          y: Math.random() * canvas.height,
          vx,
          vy,
          size,
          opacity: Math.random() * 0.6 + 0.2,
          color: colors[Math.floor(Math.random() * colors.length)],
          type,
          rotation: Math.random() * Math.PI * 2,
          rotationSpeed
        });
      }
      particlesRef.current = particles;
    };

    // Initialize geometric shapes with card suits
    const initShapes = () => {
      const shapes: GeometricShape[] = [];
      const types: GeometricShape['type'][] = ['triangle', 'square', 'circle', 'hexagon', 'diamond', 'spade', 'heart', 'club', 'dartboard'];
      
      for (let i = 0; i < 20; i++) {
        shapes.push({
          x: Math.random() * canvas.width,
          y: Math.random() * canvas.height,
          size: Math.random() * 80 + 30,
          rotation: Math.random() * Math.PI * 2,
          rotationSpeed: (Math.random() - 0.5) * 0.03,
          opacity: Math.random() * 0.15 + 0.05,
          type: types[Math.floor(Math.random() * types.length)]
        });
      }
      shapesRef.current = shapes;
    };

    // Draw gambling-themed particle
    const drawParticle = (particle: Particle) => {
      ctx.save();
      ctx.globalAlpha = particle.opacity;
      ctx.translate(particle.x, particle.y);
      ctx.rotate(particle.rotation);

      switch (particle.type) {
        case 'coin':
          // Draw coin
          ctx.fillStyle = particle.color;
          ctx.beginPath();
          ctx.arc(0, 0, particle.size, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#FFD700';
          ctx.lineWidth = 1;
          ctx.stroke();
          // Add $ symbol
          ctx.fillStyle = '#000';
          ctx.font = `${particle.size * 0.6}px Arial`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('$', 0, 0);
          break;
          
        case 'chip':
          // Draw poker chip
          ctx.fillStyle = particle.color;
          ctx.beginPath();
          ctx.arc(0, 0, particle.size, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#000';
          ctx.lineWidth = 2;
          ctx.stroke();
          // Add inner circle
          ctx.fillStyle = '#FFF';
          ctx.beginPath();
          ctx.arc(0, 0, particle.size * 0.6, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          // Add center dot
          ctx.fillStyle = '#000';
          ctx.beginPath();
          ctx.arc(0, 0, particle.size * 0.2, 0, Math.PI * 2);
          ctx.fill();
          break;
          
        case 'dart':
          // Draw dart arrow
          ctx.fillStyle = '#FF0000';
          ctx.beginPath();
          ctx.moveTo(0, -particle.size);
          ctx.lineTo(-particle.size * 0.3, 0);
          ctx.lineTo(particle.size * 0.3, 0);
          ctx.closePath();
          ctx.fill();
          // Draw dart shaft
          ctx.strokeStyle = '#8B4513';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(0, particle.size * 0.8);
          ctx.stroke();
          // Draw dart flights
          ctx.fillStyle = '#FFD700';
          ctx.beginPath();
          ctx.moveTo(0, particle.size * 0.8);
          ctx.lineTo(-particle.size * 0.2, particle.size);
          ctx.lineTo(particle.size * 0.2, particle.size);
          ctx.closePath();
          ctx.fill();
          break;
          
        case 'card':
          // Draw card
          ctx.fillStyle = '#FFF';
          ctx.fillRect(-particle.size * 0.8, -particle.size * 1.2, particle.size * 1.6, particle.size * 2.4);
          ctx.strokeStyle = '#000';
          ctx.lineWidth = 1;
          ctx.strokeRect(-particle.size * 0.8, -particle.size * 1.2, particle.size * 1.6, particle.size * 2.4);
          // Add card number in top-left corner
          ctx.fillStyle = '#FF0000';
          ctx.font = `${particle.size * 0.4}px Arial`;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'top';
          ctx.fillText('1', -particle.size * 0.7, -particle.size * 1.1);
          // Add card number in bottom-right corner (rotated 180°)
          ctx.save();
          ctx.translate(particle.size * 0.7, particle.size * 1.1);
          ctx.rotate(Math.PI);
          ctx.fillStyle = '#FF0000';
          ctx.font = `${particle.size * 0.4}px Arial`;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'top';
          ctx.fillText('1', 0, 0);
          ctx.restore();
          // Add spade symbol in center
          ctx.fillStyle = '#FF0000';
          ctx.font = `${particle.size * 0.8}px Arial`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('♠', 0, 0);
          break;
          
        case 'star':
          // Draw star
          ctx.fillStyle = particle.color;
          ctx.beginPath();
          for (let i = 0; i < 5; i++) {
            const angle = (i * Math.PI * 2) / 5 - Math.PI / 2;
            const x = Math.cos(angle) * particle.size;
            const y = Math.sin(angle) * particle.size;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.closePath();
          ctx.fill();
          break;
          
        case 'sparkle':
          // Draw sparkle
          ctx.strokeStyle = particle.color;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(-particle.size, 0);
          ctx.lineTo(particle.size, 0);
          ctx.moveTo(0, -particle.size);
          ctx.lineTo(0, particle.size);
          ctx.stroke();
          break;
      }
      ctx.restore();
    };

    // Draw gambling-themed geometric shape
    const drawShape = (shape: GeometricShape) => {
      ctx.save();
      ctx.globalAlpha = shape.opacity;
      ctx.strokeStyle = '#FFD700';
      ctx.lineWidth = 2;
      ctx.translate(shape.x, shape.y);
      ctx.rotate(shape.rotation);

      switch (shape.type) {
        case 'triangle':
          ctx.beginPath();
          ctx.moveTo(0, -shape.size / 2);
          ctx.lineTo(-shape.size / 2, shape.size / 2);
          ctx.lineTo(shape.size / 2, shape.size / 2);
          ctx.closePath();
          ctx.stroke();
          break;
        case 'square':
          ctx.strokeRect(-shape.size / 2, -shape.size / 2, shape.size, shape.size);
          break;
        case 'circle':
          ctx.beginPath();
          ctx.arc(0, 0, shape.size / 2, 0, Math.PI * 2);
          ctx.stroke();
          break;
        case 'hexagon':
          ctx.beginPath();
          for (let i = 0; i < 6; i++) {
            const angle = (i * Math.PI) / 3;
            const x = Math.cos(angle) * shape.size / 2;
            const y = Math.sin(angle) * shape.size / 2;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.closePath();
          ctx.stroke();
          break;
        case 'diamond':
          ctx.beginPath();
          ctx.moveTo(0, -shape.size / 2);
          ctx.lineTo(shape.size / 2, 0);
          ctx.lineTo(0, shape.size / 2);
          ctx.lineTo(-shape.size / 2, 0);
          ctx.closePath();
          ctx.stroke();
          break;
        case 'spade':
          // Draw spade symbol
          ctx.fillStyle = '#000';
          ctx.beginPath();
          ctx.moveTo(0, -shape.size / 2);
          ctx.quadraticCurveTo(shape.size / 3, -shape.size / 4, shape.size / 3, shape.size / 4);
          ctx.quadraticCurveTo(shape.size / 3, shape.size / 2, 0, shape.size / 3);
          ctx.quadraticCurveTo(-shape.size / 3, shape.size / 2, -shape.size / 3, shape.size / 4);
          ctx.quadraticCurveTo(-shape.size / 3, -shape.size / 4, 0, -shape.size / 2);
          ctx.fill();
          break;
        case 'heart':
          // Draw heart symbol
          ctx.fillStyle = '#FF0000';
          ctx.beginPath();
          ctx.moveTo(0, shape.size / 4);
          ctx.bezierCurveTo(-shape.size / 2, -shape.size / 4, -shape.size / 2, -shape.size / 2, 0, -shape.size / 2);
          ctx.bezierCurveTo(shape.size / 2, -shape.size / 2, shape.size / 2, -shape.size / 4, 0, shape.size / 4);
          ctx.fill();
          break;
        case 'club':
          // Draw club symbol
          ctx.fillStyle = '#000';
          ctx.beginPath();
          ctx.arc(0, -shape.size / 4, shape.size / 6, 0, Math.PI * 2);
          ctx.arc(-shape.size / 4, shape.size / 4, shape.size / 6, 0, Math.PI * 2);
          ctx.arc(shape.size / 4, shape.size / 4, shape.size / 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.moveTo(0, shape.size / 4);
          ctx.lineTo(0, shape.size / 2);
          ctx.lineWidth = shape.size / 8;
          ctx.stroke();
          break;
        case 'dartboard':
          // Draw dartboard with rings and sections
          const centerX = 0;
          const centerY = 0;
          const maxRadius = shape.size / 2;
          
          // Outer ring (double)
          ctx.fillStyle = '#FF0000';
          ctx.beginPath();
          ctx.arc(centerX, centerY, maxRadius, 0, Math.PI * 2);
          ctx.fill();
          
          // Triple ring
          ctx.fillStyle = '#000';
          ctx.beginPath();
          ctx.arc(centerX, centerY, maxRadius * 0.85, 0, Math.PI * 2);
          ctx.fill();
          
          // Double ring
          ctx.fillStyle = '#FF0000';
          ctx.beginPath();
          ctx.arc(centerX, centerY, maxRadius * 0.7, 0, Math.PI * 2);
          ctx.fill();
          
          // Single ring
          ctx.fillStyle = '#000';
          ctx.beginPath();
          ctx.arc(centerX, centerY, maxRadius * 0.55, 0, Math.PI * 2);
          ctx.fill();
          
          // Bullseye outer
          ctx.fillStyle = '#FF0000';
          ctx.beginPath();
          ctx.arc(centerX, centerY, maxRadius * 0.4, 0, Math.PI * 2);
          ctx.fill();
          
          // Bullseye inner
          ctx.fillStyle = '#000';
          ctx.beginPath();
          ctx.arc(centerX, centerY, maxRadius * 0.25, 0, Math.PI * 2);
          ctx.fill();
          
          // Center dot
          ctx.fillStyle = '#FFD700';
          ctx.beginPath();
          ctx.arc(centerX, centerY, maxRadius * 0.1, 0, Math.PI * 2);
          ctx.fill();
          break;
      }
      ctx.restore();
    };

    // Draw winning effects
    const drawWinningEffects = () => {
      winningEffectsRef.current.forEach((effect, index) => {
        effect.life--;
        if (effect.life <= 0) {
          winningEffectsRef.current.splice(index, 1);
          return;
        }

        const progress = 1 - (effect.life / effect.maxLife);
        ctx.save();
        ctx.globalAlpha = effect.opacity * (1 - progress);

        switch (effect.type) {
          case 'burst':
            // Draw burst effect
            ctx.strokeStyle = '#FFD700';
            ctx.lineWidth = 3;
            for (let i = 0; i < 8; i++) {
              const angle = (i * Math.PI * 2) / 8;
              const x = Math.cos(angle) * effect.size * progress;
              const y = Math.sin(angle) * effect.size * progress;
              ctx.beginPath();
              ctx.moveTo(effect.x, effect.y);
              ctx.lineTo(effect.x + x, effect.y + y);
              ctx.stroke();
            }
            break;
          case 'ripple':
            // Draw ripple effect
            ctx.strokeStyle = '#FFD700';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(effect.x, effect.y, effect.size * progress, 0, Math.PI * 2);
            ctx.stroke();
            break;
          case 'confetti':
            // Draw confetti
            for (let i = 0; i < 5; i++) {
              const angle = Math.random() * Math.PI * 2;
              const distance = effect.size * progress;
              const x = effect.x + Math.cos(angle) * distance;
              const y = effect.y + Math.sin(angle) * distance;
              ctx.fillStyle = ['#FFD700', '#FF6B6B', '#4ECDC4', '#45B7D1'][Math.floor(Math.random() * 4)];
              ctx.fillRect(x, y, 3, 3);
            }
            break;
        }
        ctx.restore();
      });
    };

    // Add winning effect
    const addWinningEffect = (x: number, y: number) => {
      const types: WinningEffect['type'][] = ['burst', 'ripple', 'confetti'];
      const type = types[Math.floor(Math.random() * types.length)];
      
      winningEffectsRef.current.push({
        x,
        y,
        size: Math.random() * 100 + 50,
        opacity: 1,
        life: 60,
        maxLife: 60,
        type
      });
    };

    // Draw connection lines between nearby particles
    const drawConnections = () => {
      const particles = particlesRef.current;
      ctx.strokeStyle = 'rgba(255, 215, 0, 0.2)';
      ctx.lineWidth = 1;

      for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
          const dx = particles[i].x - particles[j].x;
          const dy = particles[i].y - particles[j].y;
          const distance = Math.sqrt(dx * dx + dy * dy);

          if (distance < 120) {
            ctx.globalAlpha = (1 - distance / 120) * 0.3;
            ctx.beginPath();
            ctx.moveTo(particles[i].x, particles[i].y);
            ctx.lineTo(particles[j].x, particles[j].y);
            ctx.stroke();
          }
        }
      }
      ctx.globalAlpha = 1;
    };

    // Animation loop
    const animate = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Update and draw particles
      particlesRef.current.forEach(particle => {
        particle.x += particle.vx;
        particle.y += particle.vy;
        particle.rotation += particle.rotationSpeed;

        // Wrap around edges
        if (particle.x < 0) particle.x = canvas.width;
        if (particle.x > canvas.width) particle.x = 0;
        if (particle.y < 0) particle.y = canvas.height;
        if (particle.y > canvas.height) particle.y = 0;

        drawParticle(particle);

        // Randomly add winning effects
        if (Math.random() < 0.001) {
          addWinningEffect(particle.x, particle.y);
        }
      });

      // Update and draw shapes
      shapesRef.current.forEach(shape => {
        shape.rotation += shape.rotationSpeed;
        drawShape(shape);
      });

      // Draw connections
      drawConnections();

      // Draw winning effects
      drawWinningEffects();

      animationRef.current = requestAnimationFrame(animate);
    };

    // Initialize and start animation
    initParticles();
    initShapes();
    animate();

    return () => {
      window.removeEventListener('resize', resizeCanvas);
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 pointer-events-none z-0"
      style={{ background: 'radial-gradient(ellipse at center, rgba(20, 15, 25, 0.9) 0%, rgba(10, 8, 15, 1) 100%)' }}
    />
  );
} 