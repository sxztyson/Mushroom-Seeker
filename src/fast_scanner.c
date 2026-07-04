#include "cubiomes-master/generator.h"
#include <stdint.h>
#include <stdlib.h>

#define EXPORT __attribute__((visibility("default"))) __attribute__((used))

EXPORT int* find_mushrooms_in_rect(int mc, uint64_t seed, int minX, int maxX, int minZ, int maxZ, int step) {
    Generator g;
    setupGenerator(&g, mc, 0);
    applySeed(&g, 0, seed); // 0 = Overworld

    // Allocate a buffer for up to 1,000,000 coordinate pairs (x, z)
    // index 0 stores the total count of matches
    int max_results = 1000000;
    int* results = (int*)malloc((max_results * 2 + 1) * sizeof(int));
    if (!results) return 0;
    
    int count = 0;
    
    // Step is in block coordinates, but we want biome coordinates (scale 4)
    int step4 = step / 4;
    if (step4 < 1) step4 = 1;
    
    int minX4 = minX / 4;
    int maxX4 = maxX / 4;
    int minZ4 = minZ / 4;
    int maxZ4 = maxZ / 4;
    
    for (int z4 = minZ4; z4 <= maxZ4; z4 += step4) {
        for (int x4 = minX4; x4 <= maxX4; x4 += step4) {
            int biome = getBiomeAt(&g, 4, x4, 62, z4);
            // 14 = Mushroom Fields, 15 = Mushroom Field Shore
            if (biome == 14 || biome == 15) {
                if (count < max_results) {
                    results[1 + count * 2] = x4 * 4;
                    results[1 + count * 2 + 1] = z4 * 4;
                    count++;
                }
            }
        }
    }
    
    results[0] = count;
    return results;
}

EXPORT void free_mushrooms(int* ptr) {
    if (ptr) free(ptr);
}
