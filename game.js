// ==================== 캔버스 설정 ====================
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

canvas.width = 800;
canvas.height = 600;

// ==================== 게임 상태 관리 ====================
class GameManager {
    constructor() {
        this.state = 'waiting'; // waiting, playing, paused, gameOver, stageClear
        this.score = 0;
        this.highScore = this.loadHighScore();
        this.lives = 3;
        this.stage = 1;
        this.combo = 0;
        this.maxCombo = 0;
        this.lastHitTime = 0;
        this.comboTimeout = 2000; // 2초 내에 벽돌을 깨면 콤보 유지
    }

    loadHighScore() {
        return parseInt(localStorage.getItem('brickBreakerHighScore') || '0');
    }

    saveHighScore() {
        if (this.score > this.highScore) {
            this.highScore = this.score;
            localStorage.setItem('brickBreakerHighScore', this.highScore.toString());
            this.updateUI();
        }
    }

    addScore(points) {
        const now = Date.now();
        if (now - this.lastHitTime < this.comboTimeout) {
            this.combo++;
        } else {
            this.combo = 1;
        }
        this.lastHitTime = now;
        
        // 콤보 보너스: 콤보가 높을수록 추가 점수
        const comboBonus = Math.floor(this.combo / 5) * 5;
        const totalPoints = points + comboBonus;
        
        this.score += totalPoints;
        this.maxCombo = Math.max(this.maxCombo, this.combo);
        this.updateUI();
    }

    loseLife() {
        this.lives--;
        this.combo = 0;
        this.updateUI();
        if (this.lives <= 0) {
            this.gameOver();
        }
    }

    checkStageClear() {
        if (brickManager.getRemainingBricks() === 0) {
            this.stageClear();
        }
    }

    stageClear() {
        this.state = 'stageClear';
        this.stage++;
        this.saveHighScore();
        document.getElementById('clearScore').textContent = this.score;
        document.getElementById('stageClear').classList.remove('hidden');
        
        setTimeout(() => {
            document.getElementById('stageClear').classList.add('hidden');
            this.nextStage();
        }, 2000);
    }

    nextStage() {
        this.state = 'playing';
        brickManager.initBricks(this.stage);
        ball.reset();
        paddle.reset();
    }

    gameOver() {
        this.state = 'gameOver';
        this.saveHighScore();
        document.getElementById('gameOverText').textContent = '게임 오버';
        document.getElementById('finalScore').textContent = this.score;
        document.getElementById('finalHighScore').textContent = this.highScore;
        document.getElementById('gameOver').classList.remove('hidden');
    }

    reset() {
        this.state = 'waiting';
        this.score = 0;
        this.lives = 3;
        this.stage = 1;
        this.combo = 0;
        this.maxCombo = 0;
        this.updateUI();
        brickManager.initBricks(1);
        ball.reset();
        paddle.reset();
        itemManager.clear();
        particleManager.clear();
        document.getElementById('gameOver').classList.add('hidden');
        document.getElementById('stageClear').classList.add('hidden');
    }

    updateUI() {
        document.getElementById('score').textContent = this.score;
        document.getElementById('highScore').textContent = this.highScore;
        document.getElementById('stage').textContent = this.stage;
        document.getElementById('lives').textContent = this.lives;
        document.getElementById('combo').textContent = this.combo > 0 ? `x${this.combo}` : '0';
    }
}

// ==================== 패들 클래스 ====================
class Paddle {
    constructor() {
        this.width = 150;
        this.height = 15;
        this.x = canvas.width / 2 - this.width / 2;
        this.y = canvas.height - 40;
        this.baseWidth = 150;
        this.speed = 0.15; // 부드러운 이동을 위한 보간 속도
        this.targetX = this.x;
    }

    update() {
        // 마우스 위치에 따라 부드럽게 이동
        const rect = canvas.getBoundingClientRect();
        const mouseX = mousePos.x - rect.left;
        this.targetX = mouseX - this.width / 2;
        
        // 경계 체크
        if (this.targetX < 0) this.targetX = 0;
        if (this.targetX + this.width > canvas.width) {
            this.targetX = canvas.width - this.width;
        }
        
        // 부드러운 보간
        this.x += (this.targetX - this.x) * this.speed;
    }

    draw() {
        // 그라데이션 효과
        const gradient = ctx.createLinearGradient(this.x, this.y, this.x, this.y + this.height);
        gradient.addColorStop(0, '#4ECDC4');
        gradient.addColorStop(1, '#2a9d8f');
        
        ctx.beginPath();
        ctx.roundRect(this.x, this.y, this.width, this.height, 5);
        ctx.fillStyle = gradient;
        ctx.fill();
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.closePath();
    }

    reset() {
        this.x = canvas.width / 2 - this.width / 2;
        this.targetX = this.x;
        this.width = this.baseWidth;
    }

    expand() {
        this.width = Math.min(this.baseWidth * 1.5, canvas.width * 0.4);
    }

    shrink() {
        this.width = Math.max(this.baseWidth * 0.7, 80);
    }
}

// ==================== 공 클래스 ====================
class Ball {
    constructor() {
        this.radius = 10;
        this.reset();
    }

    reset() {
        this.x = canvas.width / 2;
        this.y = canvas.height / 2;
        const baseSpeed = 4 + gameManager.stage * 0.5; // 스테이지마다 속도 증가
        const angle = (Math.random() * Math.PI / 3) - Math.PI / 6; // -30도 ~ 30도
        this.dx = Math.sin(angle) * baseSpeed;
        this.dy = -Math.abs(Math.cos(angle) * baseSpeed);
        this.baseSpeed = baseSpeed;
    }

    update() {
        // 이전 위치 저장 (충돌 정확도 향상)
        this.prevX = this.x;
        this.prevY = this.y;
        
        this.x += this.dx;
        this.y += this.dy;

        // 좌우 벽 충돌
        if (this.x + this.radius > canvas.width || this.x - this.radius < 0) {
            this.dx = -this.dx;
            this.x = Math.max(this.radius, Math.min(canvas.width - this.radius, this.x));
            particleManager.createHitEffect(this.x, this.y, '#fff');
        }

        // 상단 벽 충돌
        if (this.y - this.radius < 0) {
            this.dy = -this.dy;
            this.y = this.radius;
            particleManager.createHitEffect(this.x, this.y, '#fff');
        }

        // 하단 벽 충돌 (라이프 감소)
        if (this.y + this.radius > canvas.height) {
            gameManager.loseLife();
            if (gameManager.lives > 0) {
                this.reset();
                canvas.parentElement.classList.add('shake');
                setTimeout(() => canvas.parentElement.classList.remove('shake'), 500);
            }
        }
    }

    draw() {
        // 그라데이션 효과
        const gradient = ctx.createRadialGradient(
            this.x - 3, this.y - 3, 0,
            this.x, this.y, this.radius
        );
        gradient.addColorStop(0, '#FFD93D');
        gradient.addColorStop(1, '#FFA500');
        
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        ctx.fillStyle = gradient;
        ctx.fill();
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.closePath();
    }

    checkPaddleCollision() {
        // 더 정확한 충돌 감지
        const nextX = this.x + this.dx;
        const nextY = this.y + this.dy;
        
        if (nextX + this.radius > paddle.x &&
            nextX - this.radius < paddle.x + paddle.width &&
            nextY + this.radius > paddle.y &&
            nextY - this.radius < paddle.y + paddle.height) {
            
            // 패들의 어느 부분에 맞았는지 계산 (0~1)
            const hitPos = (this.x - paddle.x) / paddle.width;
            
            // 좌(-1), 중(0), 우(1)에 따라 각도 조정
            const maxAngle = Math.PI / 3; // 60도
            const angle = (hitPos - 0.5) * 2 * maxAngle; // -60도 ~ 60도
            
            const speed = Math.sqrt(this.dx * this.dx + this.dy * this.dy);
            this.dx = Math.sin(angle) * speed;
            this.dy = -Math.abs(Math.cos(angle) * speed);
            
            // 공이 패들 안에 들어가지 않도록
            this.y = paddle.y - this.radius;
            
            particleManager.createHitEffect(this.x, this.y, '#4ECDC4');
        }
    }
}

// ==================== 벽돌 관리자 ====================
class BrickManager {
    constructor() {
        this.bricks = [];
        this.brickRowCount = 5;
        this.brickColumnCount = 10;
        this.brickWidth = 70;
        this.brickHeight = 20;
        this.brickPadding = 5;
        this.brickOffsetTop = 60;
        this.brickOffsetLeft = 35;
    }

    initBricks(stage) {
        this.bricks = [];
        for (let c = 0; c < this.brickColumnCount; c++) {
            this.bricks[c] = [];
            for (let r = 0; r < this.brickRowCount; r++) {
                const x = c * (this.brickWidth + this.brickPadding) + this.brickOffsetLeft;
                const y = r * (this.brickHeight + this.brickPadding) + this.brickOffsetTop;
                
                // 벽돌 타입 결정
                let type = 'normal'; // normal, strong, metal
                let hits = 1;
                let points = 10;
                
                // 스테이지에 따라 특수 벽돌 생성
                if (stage >= 2) {
                    const rand = Math.random();
                    if (rand < 0.15) { // 15% 확률로 강화 벽돌
                        type = 'strong';
                        hits = 2 + Math.floor(stage / 2);
                        points = 30;
                    } else if (rand < 0.25) { // 10% 확률로 금속 벽돌
                        type = 'metal';
                        hits = -1; // -1은 무한
                        points = 0;
                    }
                }
                
                this.bricks[c][r] = {
                    x, y, type, hits, maxHits: hits, points,
                    color: this.getBrickColor(r, type)
                };
            }
        }
    }

    getBrickColor(row, type) {
        if (type === 'metal') return '#708090';
        if (type === 'strong') return '#8B4513';
        
        const colors = ['#FF6B6B', '#4ECDC4', '#45B7D1', '#FFA07A', '#98D8C8'];
        return colors[row % colors.length];
    }

    checkCollision(ball) {
        for (let c = 0; c < this.brickColumnCount; c++) {
            for (let r = 0; r < this.brickRowCount; r++) {
                const brick = this.bricks[c][r];
                if (brick && brick.hits !== 0) {
                    // 더 정확한 충돌 감지 (이전 위치 고려)
                    const ballLeft = ball.x - ball.radius;
                    const ballRight = ball.x + ball.radius;
                    const ballTop = ball.y - ball.radius;
                    const ballBottom = ball.y + ball.radius;
                    
                    const brickLeft = brick.x;
                    const brickRight = brick.x + this.brickWidth;
                    const brickTop = brick.y;
                    const brickBottom = brick.y + this.brickHeight;
                    
                    if (ballRight > brickLeft && ballLeft < brickRight &&
                        ballBottom > brickTop && ballTop < brickBottom) {
                        
                        // 충돌 처리
                        if (brick.type === 'metal') {
                            // 금속 벽돌: 반사만 하고 안 깨짐
                            this.handleMetalBrickCollision(ball, brick);
                        } else {
                            // 일반/강화 벽돌: 맞으면 hits 감소
                            brick.hits--;
                            if (brick.hits <= 0) {
                                gameManager.addScore(brick.points);
                                this.bricks[c][r] = null;
                                
                                // 아이템 드롭 (20% 확률)
                                if (Math.random() < 0.2) {
                                    itemManager.createItem(brick.x + this.brickWidth / 2, brick.y + this.brickHeight / 2);
                                }
                                
                                particleManager.createBrickBreakEffect(brick.x + this.brickWidth / 2, brick.y + this.brickHeight / 2, brick.color);
                            } else {
                                // 강화 벽돌이 아직 안 깨졌을 때
                                particleManager.createHitEffect(ball.x, ball.y, brick.color);
                            }
                            
                            // 충돌 방향 결정
                            this.handleBrickCollision(ball, brick);
                        }
                        
                        return;
                    }
                }
            }
        }
    }

    handleBrickCollision(ball, brick) {
        const ballCenterX = ball.x;
        const ballCenterY = ball.y;
        const brickCenterX = brick.x + this.brickWidth / 2;
        const brickCenterY = brick.y + this.brickHeight / 2;
        
        const dx = ballCenterX - brickCenterX;
        const dy = ballCenterY - brickCenterY;
        
        // 더 정확한 충돌 방향 판단
        if (Math.abs(dx / this.brickWidth) > Math.abs(dy / this.brickHeight)) {
            ball.dx = -ball.dx;
        } else {
            ball.dy = -ball.dy;
        }
    }

    handleMetalBrickCollision(ball, brick) {
        // 금속 벽돌은 반사만 함
        this.handleBrickCollision(ball, brick);
        particleManager.createHitEffect(ball.x, ball.y, '#708090');
    }

    draw() {
        for (let c = 0; c < this.brickColumnCount; c++) {
            for (let r = 0; r < this.brickRowCount; r++) {
                const brick = this.bricks[c][r];
                if (brick && brick.hits !== 0) {
                    // 벽돌 그리기
                    ctx.beginPath();
                    ctx.rect(brick.x, brick.y, this.brickWidth, this.brickHeight);
                    ctx.fillStyle = brick.color;
                    ctx.fill();
                    ctx.strokeStyle = '#fff';
                    ctx.lineWidth = 1;
                    ctx.stroke();
                    ctx.closePath();
                    
                    // 강화 벽돌의 경우 hits 표시
                    if (brick.type === 'strong' && brick.hits > 0) {
                        ctx.fillStyle = '#fff';
                        ctx.font = 'bold 12px Arial';
                        ctx.textAlign = 'center';
                        ctx.fillText(brick.hits, brick.x + this.brickWidth / 2, brick.y + this.brickHeight / 2 + 4);
                    }
                    
                    // 금속 벽돌 표시
                    if (brick.type === 'metal') {
                        ctx.strokeStyle = '#FFD700';
                        ctx.lineWidth = 2;
                        ctx.stroke();
                    }
                }
            }
        }
    }

    getRemainingBricks() {
        let count = 0;
        for (let c = 0; c < this.brickColumnCount; c++) {
            for (let r = 0; r < this.brickRowCount; r++) {
                if (this.bricks[c] && this.bricks[c][r] && this.bricks[c][r].hits !== 0) {
                    count++;
                }
            }
        }
        return count;
    }
}

// ==================== 아이템 관리자 ====================
class ItemManager {
    constructor() {
        this.items = [];
        this.types = ['expand', 'shrink', 'slow', 'life'];
    }

    createItem(x, y) {
        const type = this.types[Math.floor(Math.random() * this.types.length)];
        this.items.push({
            x, y, type,
            width: 20,
            height: 20,
            speed: 2,
            color: this.getItemColor(type)
        });
    }

    getItemColor(type) {
        const colors = {
            'expand': '#4ECDC4',
            'shrink': '#FF6B6B',
            'slow': '#FFD93D',
            'life': '#FF1493'
        };
        return colors[type] || '#fff';
    }

    update() {
        for (let i = this.items.length - 1; i >= 0; i--) {
            const item = this.items[i];
            item.y += item.speed;
            
            // 패들과 충돌
            if (item.y + item.height > paddle.y &&
                item.x + item.width > paddle.x &&
                item.x < paddle.x + paddle.width) {
                this.applyItem(item.type);
                this.items.splice(i, 1);
                particleManager.createItemEffect(item.x, item.y, item.color);
            }
            
            // 화면 밖으로 나가면 제거
            if (item.y > canvas.height) {
                this.items.splice(i, 1);
            }
        }
    }

    applyItem(type) {
        switch (type) {
            case 'expand':
                paddle.expand();
                setTimeout(() => paddle.reset(), 10000);
                break;
            case 'shrink':
                paddle.shrink();
                setTimeout(() => paddle.reset(), 10000);
                break;
            case 'slow':
                const originalSpeed = Math.sqrt(ball.dx * ball.dx + ball.dy * ball.dy);
                ball.dx *= 0.7;
                ball.dy *= 0.7;
                setTimeout(() => {
                    const currentSpeed = Math.sqrt(ball.dx * ball.dx + ball.dy * ball.dy);
                    ball.dx *= originalSpeed / currentSpeed;
                    ball.dy *= originalSpeed / currentSpeed;
                }, 8000);
                break;
            case 'life':
                gameManager.lives++;
                gameManager.updateUI();
                break;
        }
    }

    draw() {
        this.items.forEach(item => {
            ctx.beginPath();
            ctx.rect(item.x, item.y, item.width, item.height);
            ctx.fillStyle = item.color;
            ctx.fill();
            ctx.strokeStyle = '#fff';
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.closePath();
        });
    }

    clear() {
        this.items = [];
    }
}

// ==================== 파티클 관리자 ====================
class ParticleManager {
    constructor() {
        this.particles = [];
    }

    createHitEffect(x, y, color) {
        for (let i = 0; i < 5; i++) {
            this.particles.push({
                x, y,
                dx: (Math.random() - 0.5) * 4,
                dy: (Math.random() - 0.5) * 4,
                life: 20,
                maxLife: 20,
                color: color,
                size: 3
            });
        }
    }

    createBrickBreakEffect(x, y, color) {
        for (let i = 0; i < 10; i++) {
            this.particles.push({
                x, y,
                dx: (Math.random() - 0.5) * 6,
                dy: (Math.random() - 0.5) * 6,
                life: 30,
                maxLife: 30,
                color: color,
                size: 4
            });
        }
    }

    createItemEffect(x, y, color) {
        for (let i = 0; i < 15; i++) {
            this.particles.push({
                x, y,
                dx: (Math.random() - 0.5) * 8,
                dy: (Math.random() - 0.5) * 8,
                life: 40,
                maxLife: 40,
                color: color,
                size: 5
            });
        }
    }

    update() {
        for (let i = this.particles.length - 1; i >= 0; i--) {
            const p = this.particles[i];
            p.x += p.dx;
            p.y += p.dy;
            p.life--;
            
            if (p.life <= 0) {
                this.particles.splice(i, 1);
            }
        }
    }

    draw() {
        this.particles.forEach(p => {
            const alpha = p.life / p.maxLife;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            ctx.fillStyle = p.color;
            ctx.globalAlpha = alpha;
            ctx.fill();
            ctx.globalAlpha = 1;
            ctx.closePath();
        });
    }

    clear() {
        this.particles = [];
    }
}

// ==================== 전역 변수 ====================
const gameManager = new GameManager();
const paddle = new Paddle();
const ball = new Ball();
const brickManager = new BrickManager();
const itemManager = new ItemManager();
const particleManager = new ParticleManager();

let mousePos = { x: canvas.width / 2, y: canvas.height / 2 };

// ==================== 이벤트 리스너 ====================
// 마우스 이동
canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    mousePos.x = e.clientX;
    mousePos.y = e.clientY;
});

// 캔버스 클릭으로 시작
canvas.addEventListener('click', () => {
    if (gameManager.state === 'waiting') {
        gameManager.state = 'playing';
        document.getElementById('startScreen').classList.add('hidden');
    }
});

// 키보드 이벤트
document.addEventListener('keydown', (e) => {
    if (e.code === 'Space') {
        e.preventDefault();
        if (gameManager.state === 'playing') {
            gameManager.state = 'paused';
            document.getElementById('pauseScreen').classList.remove('hidden');
        } else if (gameManager.state === 'paused') {
            gameManager.state = 'playing';
            document.getElementById('pauseScreen').classList.add('hidden');
        }
    }
});

// 버튼 이벤트
document.getElementById('pauseBtn').addEventListener('click', () => {
    if (gameManager.state === 'playing') {
        gameManager.state = 'paused';
        document.getElementById('pauseScreen').classList.remove('hidden');
    } else if (gameManager.state === 'paused') {
        gameManager.state = 'playing';
        document.getElementById('pauseScreen').classList.add('hidden');
    }
});

document.getElementById('resetBtn').addEventListener('click', () => {
    gameManager.reset();
    document.getElementById('startScreen').classList.remove('hidden');
    document.getElementById('pauseScreen').classList.add('hidden');
});

document.getElementById('restartBtn').addEventListener('click', () => {
    gameManager.reset();
    document.getElementById('startScreen').classList.remove('hidden');
});

// ==================== 게임 루프 ====================
let lastTime = 0;
const targetFPS = 60;
const frameTime = 1000 / targetFPS;

function gameLoop(currentTime) {
    const deltaTime = currentTime - lastTime;
    
    if (deltaTime >= frameTime) {
        // 화면 지우기
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        
        // 게임 상태에 따른 업데이트
        if (gameManager.state === 'playing') {
            paddle.update();
            ball.update();
            ball.checkPaddleCollision();
            brickManager.checkCollision(ball);
            itemManager.update();
            particleManager.update();
            gameManager.checkStageClear();
        }
        
        // 그리기
        brickManager.draw();
        itemManager.draw();
        paddle.draw();
        ball.draw();
        particleManager.draw();
        
        lastTime = currentTime - (deltaTime % frameTime);
    }
    
    requestAnimationFrame(gameLoop);
}

// 초기화
brickManager.initBricks(1);
gameManager.updateUI();
gameLoop(0);

// roundRect 폴리필 (구형 브라우저 지원)
if (!CanvasRenderingContext2D.prototype.roundRect) {
    CanvasRenderingContext2D.prototype.roundRect = function(x, y, width, height, radius) {
        this.beginPath();
        this.moveTo(x + radius, y);
        this.lineTo(x + width - radius, y);
        this.quadraticCurveTo(x + width, y, x + width, y + radius);
        this.lineTo(x + width, y + height - radius);
        this.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
        this.lineTo(x + radius, y + height);
        this.quadraticCurveTo(x, y + height, x, y + height - radius);
        this.lineTo(x, y + radius);
        this.quadraticCurveTo(x, y, x + radius, y);
        this.closePath();
    };
}
