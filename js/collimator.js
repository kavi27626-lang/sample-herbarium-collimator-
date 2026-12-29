/**
 * Pressed-Flora Collimator Mechanism.
 *
 * Emits parallel sunlight rays from a left-wall brass emitter through
 * adjustable pressed-flora lens nodes toward a right-wall receiver prism.
 * Players can rotate nodes by clicking them OR by standing near them
 * with the botanical explorer and pressing E / Space (or Q to reverse).
 */
class CollimatorNode {
  constructor(x, y, initialAngleDeg, floraType) {
    this.x = x;
    this.y = y;
    this.radius = 28;
    this.angle = (initialAngleDeg * Math.PI) / 180;
    this.targetAngle = 0; // Parallel horizontal axis
    this.tolerance = (11 * Math.PI) / 180; // Forgiving ±11° lock window
    this.floraType = floraType; // "fern" | "petal" | "clover" | "leaf"
    this.hovered = false;
    this.pulse = Math.random() * Math.PI * 2;
  }

  get normalizedDiff() {
    // Wrap difference into [-PI/2, PI/2] since a lens slit is symmetric
    let diff = (this.angle - this.targetAngle) % Math.PI;
    if (diff > Math.PI / 2) diff -= Math.PI;
    if (diff < -Math.PI / 2) diff += Math.PI;
    return diff;
  }

  get isAligned() {
    return Math.abs(this.normalizedDiff) <= this.tolerance;
  }

  rotate(stepDeg = 15) {
    this.angle += (stepDeg * Math.PI) / 180;
  }

  containsPoint(px, py) {
    return Math.hypot(px - this.x, py - this.y) <= this.radius + 8;
  }

  update(dt) {
    this.pulse += dt * 3.5;
  }

  draw(ctx, isNearby) {
    const aligned = this.isAligned;
    const glowColor = aligned ? "#fde047" : isNearby || this.hovered ? "#67e8f9" : "#a7f3d0";

    ctx.save();
    ctx.translate(this.x, this.y);

    // Subtle brass pedestal line down to the conservatory ledge
    ctx.save();
    ctx.strokeStyle = "rgba(180, 130, 56, 0.45)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, this.radius);
    ctx.lineTo(0, 180);
    ctx.stroke();
    ctx.restore();

    // Outer highlight ring when aligned, hovered, or explorer is nearby
    if (aligned || isNearby || this.hovered) {
      const pulseAlpha = 0.28 + Math.sin(this.pulse) * 0.14;
      ctx.save();
      ctx.strokeStyle = glowColor;
      ctx.globalAlpha = pulseAlpha;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(0, 0, this.radius + 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Rotate the inner glass lens & pressed-flora specimen
    ctx.save();
    ctx.rotate(this.angle);

    // Glass lens disc
    const lensGrad = ctx.createRadialGradient(-6, -6, 2, 0, 0, this.radius);
    lensGrad.addColorStop(0, "rgba(255, 255, 255, 0.42)");
    lensGrad.addColorStop(0.7, aligned ? "rgba(254, 240, 138, 0.28)" : "rgba(167, 243, 208, 0.18)");
    lensGrad.addColorStop(1, "rgba(20, 83, 45, 0.3)");
    ctx.fillStyle = lensGrad;
    ctx.beginPath();
    ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
    ctx.fill();

    // Delicate pressed-flora specimen inside the glass
    this.drawPressedFlora(ctx, aligned);

    // Parallel alignment slit/axis line inside lens
    ctx.strokeStyle = aligned ? "#fde047" : "rgba(226, 252, 245, 0.7)";
    ctx.lineWidth = aligned ? 2.6 : 1.6;
    ctx.setLineDash(aligned ? [] : [4, 4]);
    ctx.beginPath();
    ctx.moveTo(-this.radius + 4, 0);
    ctx.lineTo(this.radius - 4, 0);
    ctx.stroke();
    ctx.setLineDash([]);

    // Small brass thumb-tabs on opposite sides to signal rotation
    ctx.fillStyle = "#f59e0b";
    ctx.beginPath();
    ctx.arc(-this.radius, 0, 4, 0, Math.PI * 2);
    ctx.arc(this.radius, 0, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    // Brass rim frame
    ctx.strokeStyle = aligned ? "#fbbf24" : "#b45309";
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
    ctx.stroke();

    // Tiny "E" key prompt when explorer is close to an unaligned node
    if (isNearby && !aligned) {
      ctx.fillStyle = "rgba(11, 32, 29, 0.85)";
      ctx.strokeStyle = "#a7f3d0";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(-26, -this.radius - 26, 52, 18, 6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#fef9c3";
      ctx.font = "bold 10px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("E / Click", 0, -this.radius - 17);
    }

    ctx.restore();
  }

  drawPressedFlora(ctx, aligned) {
    ctx.save();
    ctx.strokeStyle = aligned ? "#fef08a" : "#4ade80";
    ctx.fillStyle = aligned ? "rgba(253, 224, 71, 0.55)" : "rgba(74, 222, 128, 0.55)";
    ctx.lineWidth = 1.5;

    if (this.floraType === "fern") {
      ctx.beginPath();
      ctx.moveTo(-16, 0);
      ctx.lineTo(16, 0);
      ctx.stroke();
      for (let i = -10; i <= 10; i += 6) {
        ctx.beginPath();
        ctx.ellipse(i, -6, 3, 5, -0.35, 0, Math.PI * 2);
        ctx.ellipse(i, 6, 3, 5, 0.35, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (this.floraType === "petal") {
      for (let i = 0; i < 4; i += 1) {
        ctx.save();
        ctx.rotate((Math.PI * i) / 2);
        ctx.beginPath();
        ctx.ellipse(8, 0, 7, 3.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    } else if (this.floraType === "clover") {
      for (let i = 0; i < 3; i += 1) {
        ctx.save();
        ctx.rotate((Math.PI * 2 * i) / 3);
        ctx.beginPath();
        ctx.arc(7, 0, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    } else {
      // Classic pressed botanical leaf
      ctx.beginPath();
      ctx.ellipse(0, 0, 15, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-14, 0);
      ctx.lineTo(14, 0);
      ctx.stroke();
    }

    ctx.restore();
  }
}

class CollimatorSystem {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.beamY = 235;
    this.emitterX = 36;
    this.receiverX = width - 36;
    this.rayOffsets = [-12, 0, 12]; // 3 parallel light rays
    this.nodes = [];
    this.allAligned = false;
    this.receiverGlow = 0;
  }

  setupLevel(level) {
    const floraTypes = ["fern", "petal", "clover", "leaf"];
    const nodeCount = Math.min(4, Math.max(2, level + 1)); // L1: 2, L2: 3, L3: 4
    this.nodes = [];
    this.allAligned = false;
    this.receiverGlow = 0;

    const spanStart = 220;
    const spanEnd = this.width - 220;
    const step = nodeCount > 1 ? (spanEnd - spanStart) / (nodeCount - 1) : 0;

    // Deterministic non-aligned starting angles (multiples of 15°)
    const startAngles = [45, -30, 60, -45];
    for (let i = 0; i < nodeCount; i += 1) {
      const x = spanStart + i * step;
      const angle = startAngles[i % startAngles.length];
      this.nodes.push(new CollimatorNode(x, this.beamY, angle, floraTypes[i % floraTypes.length]));
    }
  }

  getNearestNode(px, py, maxDistance = 68) {
    let best = null;
    let bestDist = maxDistance;
    for (const node of this.nodes) {
      const dist = Math.hypot(px - node.x, py - node.y);
      if (dist < bestDist) {
        bestDist = dist;
        best = node;
      }
    }
    return best;
  }

  rotateAtPoint(px, py, stepDeg = 15) {
    for (const node of this.nodes) {
      if (node.containsPoint(px, py)) {
        node.rotate(stepDeg);
        this.checkAlignment();
        return node;
      }
    }
    return null;
  }

  rotateNearest(px, py, stepDeg = 15) {
    const node = this.getNearestNode(px, py);
    if (node) {
      node.rotate(stepDeg);
      this.checkAlignment();
      return node;
    }
    return null;
  }

  updateHover(px, py) {
    for (const node of this.nodes) {
      node.hovered = node.containsPoint(px, py);
    }
  }

  checkAlignment() {
    this.allAligned = this.nodes.length > 0 && this.nodes.every((n) => n.isAligned);
  }

  get alignedCount() {
    return this.nodes.filter((n) => n.isAligned).length;
  }

  update(dt) {
    for (const node of this.nodes) {
      node.update(dt);
    }
    this.checkAlignment();
    const targetGlow = this.allAligned ? 1 : 0;
    this.receiverGlow += (targetGlow - this.receiverGlow) * Math.min(1, dt * 6);
  }

  draw(ctx, playerX, playerY) {
    this.drawEmitter(ctx);
    this.drawParallelRays(ctx);
    this.drawReceiver(ctx);

    const nearest = this.getNearestNode(playerX, playerY);
    for (const node of this.nodes) {
      node.draw(ctx, node === nearest);
    }
  }

  drawEmitter(ctx) {
    ctx.save();
    ctx.translate(this.emitterX, this.beamY);

    // Brass housing mounted on left glass wall
    ctx.fillStyle = "#b45309";
    ctx.beginPath();
    ctx.roundRect(-22, -30, 34, 60, 8);
    ctx.fill();
    ctx.strokeStyle = "#fbbf24";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Glowing sunlit aperture
    ctx.shadowColor = "#fef08a";
    ctx.shadowBlur = 18;
    ctx.fillStyle = "#fef9c3";
    ctx.fillRect(8, -20, 8, 40);
    ctx.restore();
  }

  drawParallelRays(ctx) {
    ctx.save();
    const sorted = [...this.nodes].sort((a, b) => a.x - b.x);

    for (const offsetY of this.rayOffsets) {
      const startY = this.beamY + offsetY;
      let currX = this.emitterX + 12;
      let currY = startY;
      let deflected = false;

      ctx.beginPath();
      ctx.moveTo(currX, currY);

      for (const node of sorted) {
        ctx.lineTo(node.x, currY);
        if (!node.isAligned) {
          // Deflect ray proportionally to node misalignment
          const slope = Math.tan(node.normalizedDiff) * 0.85;
          const endX = this.receiverX - 10;
          const endY = currY + (endX - node.x) * slope;
          this.strokeRay(ctx, "#fde68a", 0.52);
          ctx.beginPath();
          ctx.moveTo(node.x, currY);
          ctx.lineTo(endX, endY);
          this.strokeRay(ctx, "#fda4af", 0.65);
          deflected = true;
          break;
        }
        currX = node.x;
      }

      if (!deflected) {
        ctx.lineTo(this.receiverX - 10, currY);
        this.strokeRay(ctx, "#fef08a", 0.92);
      }
    }

    ctx.restore();
  }

  strokeRay(ctx, color, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 12;
    ctx.lineWidth = 3;
    ctx.stroke();

    // Crisp bright center core
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }

  drawReceiver(ctx) {
    const active = this.allAligned;
    ctx.save();
    ctx.translate(this.receiverX, this.beamY);

    // Outer radiant aura when all parallel rays connect
    if (this.receiverGlow > 0.05) {
      ctx.save();
      ctx.globalAlpha = this.receiverGlow * 0.65;
      ctx.shadowColor = "#34d399";
      ctx.shadowBlur = 32;
      ctx.fillStyle = "#6ee7b7";
      ctx.beginPath();
      ctx.arc(-4, 0, 32, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Brass receiver frame
    ctx.fillStyle = "#78350f";
    ctx.beginPath();
    ctx.roundRect(-12, -32, 34, 64, 8);
    ctx.fill();
    ctx.strokeStyle = active ? "#fde047" : "#a7f3d0";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Crystal prism lens
    ctx.fillStyle = active ? "#fde047" : "rgba(167, 243, 208, 0.35)";
    ctx.beginPath();
    ctx.moveTo(-16, -22);
    ctx.lineTo(-4, 0);
    ctx.lineTo(-16, 22);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }
}
