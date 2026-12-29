/**
 * Pressed-Flora Collimator Mechanism with Horizontal & Vertical Rails.
 *
 * - Draws brass horizontal and vertical collimator rails with intersection brackets.
 * - Nodes glide smoothly between permitted rail intersections.
 * - Collision detection prevents nodes from overlapping on the same intersection.
 * - Left-click rotates a node (+15°); right-click rotates (-15°).
 * - Dragging a node slides it along the rails to another permitted position.
 * - Standing near a node and pressing E / Space / Q also rotates it.
 */
class CollimatorNode {
  constructor(col, row, x, y, initialAngleDeg, floraType, charge = "+") {
    this.col = col;
    this.row = row;
    this.x = x;
    this.y = y;
    this.targetX = x;
    this.targetY = y;
    this.radius = 26;
    this.angle = (initialAngleDeg * Math.PI) / 180;
    this.targetAngle = 0; // Horizontal parallel ray axis
    this.tolerance = (11 * Math.PI) / 180;
    this.floraType = floraType;
    this.charge = charge; // "+" (positive) or "-" (negative)
    this.hovered = false;
    this.dragging = false;
    this.bumpFlash = 0;
    this.shakeTimer = 0;
    this.pulse = Math.random() * Math.PI * 2;
  }

  get normalizedDiff() {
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

  setGridTarget(col, row, x, y) {
    this.col = col;
    this.row = row;
    this.targetX = x;
    this.targetY = y;
  }

  containsPoint(px, py) {
    return Math.hypot(px - this.x, py - this.y) <= this.radius + 8;
  }

  update(dt) {
    this.pulse += dt * 3.5;
    if (this.bumpFlash > 0) {
      this.bumpFlash = Math.max(0, this.bumpFlash - dt * 2.5);
    }
    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    }

    // Smoothly glide toward the permitted rail position
    const lerp = Math.min(1, dt * 11);
    this.x += (this.targetX - this.x) * lerp;
    this.y += (this.targetY - this.y) * lerp;
  }

  draw(ctx, isNearby, beamY) {
    const onBeam = Math.abs(this.y - beamY) < 18;
    const aligned = this.isAligned && onBeam;
    const glowColor =
      this.bumpFlash > 0
        ? "#fb7185"
        : aligned
          ? "#fde047"
          : isNearby || this.hovered || this.dragging
            ? "#67e8f9"
            : "#a7f3d0";

    ctx.save();
    const shakeX =
      this.shakeTimer > 0 ? Math.sin(this.shakeTimer * 48) * 6 * (this.shakeTimer / 0.32) : 0;
    ctx.translate(this.x + shakeX, this.y);

    // Outer highlight ring
    if (aligned || isNearby || this.hovered || this.dragging || this.bumpFlash > 0) {
      const pulseAlpha = 0.32 + Math.sin(this.pulse) * 0.14;
      ctx.save();
      ctx.strokeStyle = glowColor;
      ctx.globalAlpha = this.bumpFlash > 0 ? 0.75 : pulseAlpha;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(0, 0, this.radius + 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Rotatable lens & pressed flora
    ctx.save();
    ctx.rotate(this.angle);

    const lensGrad = ctx.createRadialGradient(-6, -6, 2, 0, 0, this.radius);
    lensGrad.addColorStop(0, "rgba(255, 255, 255, 0.44)");
    lensGrad.addColorStop(
      0.7,
      aligned ? "rgba(254, 240, 138, 0.3)" : "rgba(167, 243, 208, 0.2)"
    );
    lensGrad.addColorStop(1, "rgba(20, 83, 45, 0.32)");
    ctx.fillStyle = lensGrad;
    ctx.beginPath();
    ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
    ctx.fill();

    this.drawPressedFlora(ctx, aligned);

    // Alignment slit line
    ctx.strokeStyle = aligned ? "#fde047" : "rgba(226, 252, 245, 0.72)";
    ctx.lineWidth = aligned ? 2.6 : 1.6;
    ctx.setLineDash(aligned ? [] : [4, 4]);
    ctx.beginPath();
    ctx.moveTo(-this.radius + 4, 0);
    ctx.lineTo(this.radius - 4, 0);
    ctx.stroke();
    ctx.setLineDash([]);

    // Brass rotation tabs
    ctx.fillStyle = "#f59e0b";
    ctx.beginPath();
    ctx.arc(-this.radius, 0, 3.8, 0, Math.PI * 2);
    ctx.arc(this.radius, 0, 3.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Brass outer rim
    ctx.strokeStyle = aligned ? "#fbbf24" : this.bumpFlash > 0 ? "#fb7185" : "#b45309";
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
    ctx.stroke();

    // Positive (+) / Negative (-) charge badge on top-right rim
    const isPos = this.charge === "+";
    ctx.save();
    ctx.translate(this.radius * 0.72, -this.radius * 0.72);
    ctx.fillStyle = isPos ? "#ea580c" : "#0284c7";
    ctx.beginPath();
    ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#fffbeb";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 12px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(isPos ? "+" : "−", 0, 0.5);
    ctx.restore();

    // Helper prompt when explorer is near or hovering
    if ((isNearby || this.hovered) && !aligned) {
      ctx.fillStyle = "rgba(11, 32, 29, 0.85)";
      ctx.strokeStyle = "#a7f3d0";
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.roundRect(-34, -this.radius - 24, 68, 17, 6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#fef9c3";
      ctx.font = "bold 9.5px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(onBeam ? "Click / Drag" : "Drag to Rail", 0, -this.radius - 15.5);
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
      ctx.moveTo(-15, 0);
      ctx.lineTo(15, 0);
      ctx.stroke();
      for (let i = -9; i <= 9; i += 6) {
        ctx.beginPath();
        ctx.ellipse(i, -5.5, 2.8, 4.5, -0.35, 0, Math.PI * 2);
        ctx.ellipse(i, 5.5, 2.8, 4.5, 0.35, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (this.floraType === "petal") {
      for (let i = 0; i < 4; i += 1) {
        ctx.save();
        ctx.rotate((Math.PI * i) / 2);
        ctx.beginPath();
        ctx.ellipse(7.5, 0, 6.5, 3.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    } else if (this.floraType === "clover") {
      for (let i = 0; i < 3; i += 1) {
        ctx.save();
        ctx.rotate((Math.PI * 2 * i) / 3);
        ctx.beginPath();
        ctx.arc(6.5, 0, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    } else {
      ctx.beginPath();
      ctx.ellipse(0, 0, 14, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-13, 0);
      ctx.lineTo(13, 0);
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
    this.rayOffsets = [-12, 0, 12];

    // Permitted horizontal & vertical rail grid coordinates
    this.colsX = [220, 380, 520, 680];
    this.rowsY = [155, 235, 315]; // middle row (index 1) is the active beam rail
    this.beamRow = 1;

    this.nodes = [];
    this.allAligned = false;
    this.receiverGlow = 0;
    this.rayOffsets = [-16, 0, 16];
    this.targetHits = [false, false, false];
    this.prevTargetHits = [false, false, false];
    this.ripples = []; // Expanding ring effects on successful aperture lock
    this.draggedNode = null;
    this.selectedNode = null;
    this.dragStartX = 0;
    this.dragStartY = 0;
    this.didDrag = false;
    this.feedbackMessages = []; // Floating invalid-move messages
    this.invalidRail = null; // { type: "col"|"row", index, timer }
    this.conflictPair = null; // { a, b, timer }
  }

  setupLevel(level) {
    this.level = level;
    this.splitLanes = level >= 2;
    this.activeRows = this.splitLanes ? [0, 2] : [this.beamRow];

    const floraTypes = ["fern", "petal", "clover", "leaf"];
    const nodeCount = Math.min(4, Math.max(2, level + 1)); // L1: 2, L2: 3, L3: 4
    this.nodes = [];
    this.allAligned = false;
    this.receiverGlow = 0;
    this.rayOffsets = [-16, 0, 16];
    this.targetHits = this.activeRows.map(() => false);
    this.prevTargetHits = this.activeRows.map(() => false);
    this.ripples = []; // Expanding ring effects on successful aperture lock
    this.draggedNode = null;
    this.selectedNode = null;

    // Level 1 is a gentle tutorial room:
    // - Node 1 (+) is already on the beam rail, just 15° off (1 click/E rotates it)
    // - Node 2 (-) is already aligned at 0°, just 1 rail above (1 drag down places it)
    const layouts = [
      [
        { col: 1, row: 1, angle: 15, charge: "+" },
        { col: 2, row: 0, angle: 0, charge: "-" },
      ],
      [
        { col: 0, row: 1, angle: 30, charge: "+" },
        { col: 1, row: 0, angle: -45, charge: "-" },
        { col: 3, row: 2, angle: 60, charge: "+" },
      ],
      [
        { col: 0, row: 2, angle: 45, charge: "+" },
        { col: 1, row: 1, angle: -30, charge: "-" },
        { col: 2, row: 0, angle: 60, charge: "+" },
        { col: 3, row: 1, angle: -45, charge: "-" },
      ],
    ];

    const preset = layouts[Math.min(layouts.length - 1, Math.max(0, nodeCount - 2))];
    for (let i = 0; i < preset.length; i += 1) {
      const p = preset[i];
      this.nodes.push(
        new CollimatorNode(
          p.col,
          p.row,
          this.colsX[p.col],
          this.rowsY[p.row],
          p.angle,
          floraTypes[i % floraTypes.length],
          p.charge
        )
      );
    }
  }

  isOccupied(col, row, excludeNode = null) {
    return this.nodes.some(
      (n) => n !== excludeNode && n.col === col && n.row === row
    );
  }

  findNearestRailSlot(px, py) {
    let bestCol = 0;
    let bestRow = 0;
    let bestDist = Infinity;

    for (let c = 0; c < this.colsX.length; c += 1) {
      for (let r = 0; r < this.rowsY.length; r += 1) {
        const d = Math.hypot(px - this.colsX[c], py - this.rowsY[r]);
        if (d < bestDist) {
          bestDist = d;
          bestCol = c;
          bestRow = r;
        }
      }
    }
    return { col: bestCol, row: bestRow, dist: bestDist };
  }

  findChargeConflictNode(node, col, row) {
    return this.nodes.find((other) => {
      if (other === node || other.charge !== node.charge) return false;
      if (other.col === col) return { type: "col", index: col };
      if (row !== this.beamRow && other.row === row) return { type: "row", index: row };
      return false;
    });
  }

  triggerInvalidFeedback(node, reason, railInfo = null, conflictNode = null) {
    node.bumpFlash = 1;
    node.shakeTimer = 0.32;
    this.feedbackMessages.push({
      x: node.x,
      y: node.y - node.radius - 14,
      text: reason,
      life: 1.15,
      maxLife: 1.15,
    });
    if (railInfo) {
      this.invalidRail = { ...railInfo, timer: 0.75 };
    }
    if (conflictNode) {
      this.conflictPair = { a: node, b: conflictNode, timer: 0.75 };
    }
  }

  tryMoveNode(node, col, row) {
    if (col === node.col && row === node.row) return false;

    if (this.isOccupied(col, row, node)) {
      this.triggerInvalidFeedback(node, "Slot Occupied!");
      return false;
    }

    const conflictNode = this.findChargeConflictNode(node, col, row);
    if (conflictNode) {
      const sameCol = conflictNode.col === col;
      const railInfo = sameCol
        ? { type: "col", index: col }
        : { type: "row", index: row };
      const symbol = node.charge === "+" ? "+" : "−";
      this.triggerInvalidFeedback(
        node,
        `Same Charge (${symbol}) on Rail!`,
        railInfo,
        conflictNode
      );
      return false;
    }

    node.setGridTarget(col, row, this.colsX[col], this.rowsY[row]);
    this.checkAlignment();
    return true;
  }

  selectNextNode() {
    if (this.nodes.length === 0) return null;
    const idx = this.selectedNode ? this.nodes.indexOf(this.selectedNode) : -1;
    this.selectedNode = this.nodes[(idx + 1) % this.nodes.length];
    return this.selectedNode;
  }

  slideSelected(dCol, dRow, playerX, playerY) {
    const node = this.selectedNode || this.getNearestNode(playerX, playerY);
    if (!node) return null;
    this.selectedNode = node;
    const nextCol = Math.max(0, Math.min(this.colsX.length - 1, node.col + dCol));
    const nextRow = Math.max(0, Math.min(this.rowsY.length - 1, node.row + dRow));
    if (nextCol === node.col && nextRow === node.row) return null;
    this.tryMoveNode(node, nextCol, nextRow);
    return node;
  }

  startDrag(px, py) {
    for (const node of this.nodes) {
      if (node.containsPoint(px, py)) {
        this.draggedNode = node;
        this.selectedNode = node;
        node.dragging = true;
        this.dragStartX = px;
        this.dragStartY = py;
        this.didDrag = false;
        return node;
      }
    }
    return null;
  }

  moveDrag(px, py) {
    this.updateHover(px, py);
    if (!this.draggedNode) return null;

    if (Math.hypot(px - this.dragStartX, py - this.dragStartY) > 10) {
      this.didDrag = true;
    }

    if (this.didDrag) {
      const slot = this.findNearestRailSlot(px, py);
      if (slot.dist < 58) {
        this.tryMoveNode(this.draggedNode, slot.col, slot.row);
      }
    }
    return this.draggedNode;
  }

  endDrag(px, py) {
    if (!this.draggedNode) return { node: null, rotated: false, moved: false };
    const node = this.draggedNode;
    node.dragging = false;
    this.draggedNode = null;
    this.selectedNode = null;

    if (!this.didDrag) {
      // Short click rotates the node
      node.rotate(15);
      this.checkAlignment();
      return { node, rotated: true, moved: false };
    }

    const slot = this.findNearestRailSlot(px, py);
    const moved = this.tryMoveNode(node, slot.col, slot.row);
    return { node, rotated: false, moved };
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
    const node = this.selectedNode || this.getNearestNode(px, py);
    if (node) {
      this.selectedNode = node;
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
    this.allAligned =
      this.nodes.length > 0 &&
      this.nodes.every((n) => this.activeRows.includes(n.row) && n.isAligned);
  }

  get alignedCount() {
    return this.nodes.filter((n) => this.activeRows.includes(n.row) && n.isAligned).length;
  }

  update(dt) {
    for (const node of this.nodes) {
      node.update(dt);
    }
    for (let i = this.feedbackMessages.length - 1; i >= 0; i -= 1) {
      const msg = this.feedbackMessages[i];
      msg.y -= 28 * dt;
      msg.life -= dt;
      if (msg.life <= 0) this.feedbackMessages.splice(i, 1);
    }
    if (this.invalidRail) {
      this.invalidRail.timer -= dt;
      if (this.invalidRail.timer <= 0) this.invalidRail = null;
    }
    if (this.conflictPair) {
      this.conflictPair.timer -= dt;
      if (this.conflictPair.timer <= 0) this.conflictPair = null;
    }
    for (let i = this.ripples.length - 1; i >= 0; i -= 1) {
      const r = this.ripples[i];
      r.radius += 72 * dt;
      r.alpha -= 1.4 * dt;
      if (r.alpha <= 0) this.ripples.splice(i, 1);
    }
    this.checkAlignment();
    this.checkTargetApertureHits();
    const targetGlow = this.allAligned ? 1 : 0;
    this.receiverGlow += (targetGlow - this.receiverGlow) * Math.min(1, dt * 6);
  }

  checkTargetApertureHits() {
    if (this.splitLanes) {
      for (let i = 0; i < this.activeRows.length; i += 1) {
        const laneY = this.rowsY[this.activeRows[i]];
        const laneNodes = this.nodes.filter((n) => Math.abs(n.y - laneY) < 18);
        const hit = laneNodes.length > 0 && laneNodes.every((n) => n.isAligned);
        if (hit && !this.prevTargetHits[i]) {
          this.ripples.push({
            x: this.receiverX - 10,
            y: laneY,
            radius: 10,
            alpha: 0.95,
          });
        }
        this.targetHits[i] = hit;
        this.prevTargetHits[i] = hit;
      }
      return;
    }

    const beamNodes = this.nodes
      .filter((n) => Math.abs(n.y - this.beamY) < 18)
      .sort((a, b) => a.x - b.x);
    const blocked = beamNodes.some((n) => !n.isAligned);

    for (let i = 0; i < this.rayOffsets.length; i += 1) {
      const hit = !blocked;
      if (hit && !this.prevTargetHits[i]) {
        this.ripples.push({
          x: this.receiverX - 10,
          y: this.beamY + this.rayOffsets[i],
          radius: 8,
          alpha: 0.95,
        });
      }
      this.targetHits[i] = hit;
      this.prevTargetHits[i] = hit;
    }
  }

  draw(ctx, playerX, playerY) {
    this.drawRails(ctx);
    this.drawInvalidRailHighlight(ctx);
    this.drawEmitter(ctx);
    this.drawParallelRays(ctx);
    this.drawReceiver(ctx);

    const nearest = this.getNearestNode(playerX, playerY);
    for (const node of this.nodes) {
      node.draw(ctx, node === nearest || node === this.selectedNode, this.beamY);
    }

    this.drawInvalidFeedback(ctx);
  }

  drawInvalidRailHighlight(ctx) {
    if (!this.invalidRail) return;
    const alpha = Math.min(1, this.invalidRail.timer / 0.75) * 0.85;
    const leftX = this.colsX[0] - 40;
    const rightX = this.colsX[this.colsX.length - 1] + 40;
    const topY = this.rowsY[0] - 24;
    const bottomY = this.rowsY[this.rowsY.length - 1] + 24;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = "#fb7185";
    ctx.shadowColor = "#e11d48";
    ctx.shadowBlur = 14;
    ctx.lineWidth = 6;
    ctx.beginPath();
    if (this.invalidRail.type === "col") {
      const x = this.colsX[this.invalidRail.index];
      ctx.moveTo(x, topY);
      ctx.lineTo(x, bottomY);
    } else {
      const y = this.rowsY[this.invalidRail.index];
      ctx.moveTo(leftX, y);
      ctx.lineTo(rightX, y);
    }
    ctx.stroke();
    ctx.restore();
  }

  drawInvalidFeedback(ctx) {
    // Dashed coral repulsion line between conflicting same-charge nodes
    if (this.conflictPair) {
      const alpha = Math.min(1, this.conflictPair.timer / 0.75);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = "#fb7185";
      ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.moveTo(this.conflictPair.a.x, this.conflictPair.a.y);
      ctx.lineTo(this.conflictPair.b.x, this.conflictPair.b.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // Floating toast warnings
    for (const msg of this.feedbackMessages) {
      const alpha = Math.max(0, Math.min(1, msg.life / (msg.maxLife * 0.45)));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = "bold 11px system-ui, sans-serif";
      const tw = ctx.measureText(msg.text).width + 18;
      ctx.fillStyle = "rgba(136, 19, 55, 0.92)";
      ctx.strokeStyle = "#fda4af";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(msg.x - tw / 2, msg.y - 12, tw, 22, 8);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#fff1f2";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(msg.text, msg.x, msg.y - 1);
      ctx.restore();
    }
  }

  drawRails(ctx) {
    const leftX = this.colsX[0] - 40;
    const rightX = this.colsX[this.colsX.length - 1] + 40;
    const topY = this.rowsY[0] - 24;
    const bottomY = this.rowsY[this.rowsY.length - 1] + 24;

    ctx.save();

    // Horizontal brass rails
    for (let r = 0; r < this.rowsY.length; r += 1) {
      const y = this.rowsY[r];
      const isActiveLane = this.activeRows ? this.activeRows.includes(r) : r === this.beamRow;
      ctx.strokeStyle = isActiveLane
        ? "rgba(251, 191, 36, 0.52)"
        : "rgba(180, 130, 56, 0.34)";
      ctx.lineWidth = isActiveLane ? 5 : 4;
      ctx.beginPath();
      ctx.moveTo(leftX, y);
      ctx.lineTo(rightX, y);
      ctx.stroke();

      // Subtle rail highlight
      ctx.strokeStyle = "rgba(254, 249, 195, 0.28)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(leftX, y - 1);
      ctx.lineTo(rightX, y - 1);
      ctx.stroke();
    }

    // Vertical brass rails
    for (const x of this.colsX) {
      ctx.strokeStyle = "rgba(180, 130, 56, 0.38)";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x, topY);
      ctx.lineTo(x, bottomY);
      ctx.stroke();
    }

    // Intersection mounting brackets (permitted rail positions)
    for (let c = 0; c < this.colsX.length; c += 1) {
      for (let r = 0; r < this.rowsY.length; r += 1) {
        const x = this.colsX[c];
        const y = this.rowsY[r];
        ctx.fillStyle =
          r === this.beamRow ? "rgba(253, 224, 71, 0.5)" : "rgba(167, 243, 208, 0.35)";
        ctx.beginPath();
        ctx.arc(x, y, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "rgba(120, 53, 15, 0.7)";
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  drawEmitter(ctx) {
    const active = this.allAligned;
    ctx.save();
    ctx.translate(this.emitterX, this.beamY);

    if (this.splitLanes) {
      ctx.restore();
      for (const rowIdx of this.activeRows) {
        const y = this.rowsY[rowIdx];
        ctx.save();
        ctx.translate(this.emitterX, y);
        ctx.fillStyle = "#b45309";
        ctx.beginPath();
        ctx.roundRect(-22, -22, 34, 44, 8);
        ctx.fill();
        ctx.strokeStyle = active ? "#fde047" : "#fbbf24";
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.shadowColor = "#fef08a";
        ctx.shadowBlur = 16;
        ctx.fillStyle = "#fef9c3";
        ctx.fillRect(8, -14, 8, 28);
        ctx.restore();
      }
      return;
    }

    ctx.fillStyle = "#b45309";
    ctx.beginPath();
    ctx.roundRect(-22, -30, 34, 60, 8);
    ctx.fill();
    ctx.strokeStyle = "#fbbf24";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.shadowColor = "#fef08a";
    ctx.shadowBlur = 18;
    ctx.fillStyle = "#fef9c3";
    ctx.fillRect(8, -20, 8, 40);
    ctx.restore();
  }

  drawParallelRays(ctx) {
    ctx.save();

    if (this.splitLanes) {
      for (const rowIdx of this.activeRows) {
        const laneY = this.rowsY[rowIdx];
        const laneNodes = this.nodes
          .filter((n) => Math.abs(n.y - laneY) < 18)
          .sort((a, b) => a.x - b.x);
        for (const offsetY of [-9, 9]) {
          const startY = laneY + offsetY;
          let currY = startY;
          let deflected = false;
          ctx.beginPath();
          ctx.moveTo(this.emitterX + 12, currY);
          for (const node of laneNodes) {
            ctx.lineTo(node.x, currY);
            if (!node.isAligned) {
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
          }
          if (!deflected) {
            ctx.lineTo(this.receiverX - 10, currY);
            const laneAligned = laneNodes.length > 0 && laneNodes.every((n) => n.isAligned);
            this.strokeRay(ctx, laneAligned ? "#fef08a" : "#bae6fd", laneAligned ? 0.92 : 0.62);
          }
        }
      }
      ctx.restore();
      return;
    }

    const beamNodes = this.nodes
      .filter((n) => Math.abs(n.y - this.beamY) < 18)
      .sort((a, b) => a.x - b.x);

    for (const offsetY of this.rayOffsets) {
      const startY = this.beamY + offsetY;
      let currX = this.emitterX + 12;
      let currY = startY;
      let deflected = false;

      ctx.beginPath();
      ctx.moveTo(currX, currY);

      for (const node of beamNodes) {
        ctx.lineTo(node.x, currY);
        if (!node.isAligned) {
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
        this.strokeRay(ctx, this.allAligned ? "#fef08a" : "#bae6fd", this.allAligned ? 0.95 : 0.72);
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

    ctx.shadowBlur = 0;
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }

  drawReceiver(ctx) {
    const active = this.allAligned;
    if (this.splitLanes) {
      for (let i = 0; i < this.activeRows.length; i += 1) {
        const y = this.rowsY[this.activeRows[i]];
        const hit = this.targetHits[i];
        ctx.save();
        ctx.translate(this.receiverX, y);

        if (hit) {
          ctx.save();
          ctx.globalAlpha = 0.6;
          ctx.shadowColor = active ? "#fde047" : "#34d399";
          ctx.shadowBlur = 24;
          ctx.fillStyle = active ? "#fde047" : "#6ee7b7";
          ctx.beginPath();
          ctx.arc(-4, 0, 26, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        ctx.fillStyle = "#78350f";
        ctx.beginPath();
        ctx.roundRect(-14, -24, 36, 48, 8);
        ctx.fill();
        ctx.strokeStyle = hit ? "#fde047" : "#a7f3d0";
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.fillStyle = hit ? (active ? "#fde047" : "#6ee7b7") : "rgba(167, 243, 208, 0.25)";
        ctx.strokeStyle = hit ? "#ffffff" : "rgba(167, 243, 208, 0.65)";
        ctx.lineWidth = hit ? 2 : 1.5;
        ctx.beginPath();
        ctx.arc(-10, 0, hit ? 9 : 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Individual target completion indicator badge (T1 / T2)
        ctx.fillStyle = hit ? "#ecfdf5" : "#cbd5e1";
        ctx.font = "bold 9.5px system-ui, sans-serif";
        ctx.textAlign = "right";
        ctx.textBaseline = "middle";
        ctx.fillText(hit ? `T${i + 1} ✓` : `T${i + 1}`, -24, 0);
        ctx.restore();
      }
      for (const r of this.ripples) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, r.alpha);
        ctx.strokeStyle = "#fde047";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      return;
    }

    ctx.save();
    ctx.translate(this.receiverX, this.beamY);

    if (this.receiverGlow > 0.05) {
      ctx.save();
      ctx.globalAlpha = this.receiverGlow * 0.65;
      ctx.shadowColor = "#34d399";
      ctx.shadowBlur = 32;
      ctx.fillStyle = "#6ee7b7";
      ctx.beginPath();
      ctx.arc(-4, 0, 38, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Ornate brass receiver housing
    ctx.fillStyle = "#78350f";
    ctx.beginPath();
    ctx.roundRect(-14, -40, 36, 80, 10);
    ctx.fill();
    ctx.strokeStyle = active ? "#fde047" : "#a7f3d0";
    ctx.lineWidth = 2;
    ctx.stroke();

    // 3 individual glowing target apertures (one for each parallel ray)
    for (let i = 0; i < this.rayOffsets.length; i += 1) {
      const oy = this.rayOffsets[i];
      const hit = this.targetHits[i];
      ctx.save();
      ctx.translate(-10, oy);

      if (hit) {
        ctx.shadowColor = active ? "#fde047" : "#34d399";
        ctx.shadowBlur = 18;
      }

      // Outer aperture ring
      ctx.fillStyle = hit ? (active ? "#fde047" : "#6ee7b7") : "rgba(167, 243, 208, 0.2)";
      ctx.strokeStyle = hit ? "#ffffff" : "rgba(167, 243, 208, 0.65)";
      ctx.lineWidth = hit ? 2 : 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, hit ? 7.5 : 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Inner bright iris core when ray successfully enters
      if (hit) {
        ctx.shadowBlur = 0;
        ctx.fillStyle = "#fffbeb";
        ctx.beginPath();
        ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    ctx.restore();

    // Expanding shockwave ripples on newly aligned target apertures
    for (const r of this.ripples) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, r.alpha);
      ctx.strokeStyle = "#fde047";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }
}
