package report

import (
	"fmt"
	"math"
	"strconv"
	"strings"
	"testing"
)

func TestWorkspaceAccessibilityColorTokensMeetContrastGates(t *testing.T) {
	tests := []struct {
		name, foreground, background string
		minimum                      float64
	}{
		{name: "light text", foreground: "#253944", background: "#ffffff", minimum: 4.5},
		{name: "light muted text", foreground: "#5c7280", background: "#ffffff", minimum: 4.5},
		{name: "light warning text", foreground: "#8e652c", background: "#ffffff", minimum: 4.5},
		{name: "dark text", foreground: "#d9e3e9", background: "#101920", minimum: 4.5},
		{name: "dark muted text", foreground: "#8195a3", background: "#101920", minimum: 4.5},
		{name: "dark warning text", foreground: "#dcb480", background: "#101920", minimum: 4.5},
		{name: "light focus", foreground: "#317c64", background: "#ffffff", minimum: 3},
		{name: "dark focus", foreground: "#9cdec7", background: "#101920", minimum: 3},
		{name: "explore light focus", foreground: "#317c64", background: "#f5f8fa", minimum: 3},
		{name: "explore light muted", foreground: "#506d7c", background: "#edf3f5", minimum: 4.5},
		{name: "explore focus", foreground: "#91d9c0", background: "#10171e", minimum: 3},
	}
	for _, test := range tests {
		t.Run(test.name, func(t *testing.T) {
			ratio := contrastRatio(test.foreground, test.background)
			if ratio < test.minimum {
				t.Fatalf("contrast %s on %s = %.2f, want >= %.1f", test.foreground, test.background, ratio, test.minimum)
			}
		})
	}
	for _, token := range []string{"--text:#253944", "--muted:#5c7280", "--amber:#8e652c", "--text:#d9e3e9", "--muted:#8195a3", "--amber:#dcb480", "outline:2px solid var(--mint)", "outline:2px solid var(--explore-accent)", "--explore-accent:#317c64"} {
		if !strings.Contains(uiCSS, token) {
			t.Errorf("report template missing tested accessibility token %q", token)
		}
	}
}

func contrastRatio(foreground, background string) float64 {
	light, dark := relativeLuminance(foreground), relativeLuminance(background)
	if dark > light {
		light, dark = dark, light
	}
	return (light + .05) / (dark + .05)
}

func relativeLuminance(value string) float64 {
	if len(value) != 7 || value[0] != '#' {
		panic(fmt.Sprintf("invalid color %q", value))
	}
	channels := make([]float64, 3)
	for i := range channels {
		encoded, err := strconv.ParseUint(value[1+i*2:3+i*2], 16, 8)
		if err != nil {
			panic(err)
		}
		channel := float64(encoded) / 255
		if channel <= .04045 {
			channels[i] = channel / 12.92
		} else {
			channels[i] = math.Pow((channel+.055)/1.055, 2.4)
		}
	}
	return .2126*channels[0] + .7152*channels[1] + .0722*channels[2]
}
